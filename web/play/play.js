import * as sound from '../sound.js';
import { createStage as createFlat } from '../flat.js';
import { parts } from '../rules.js';
import { NAME, LANGS, deal, readNumber, readClock, fooled, amount, inWords, tricky, verdict, short, buildVote, tally, others, summary, shareText } from './game.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(done => setTimeout(done, ms));
const click = (id, type = 'click') => new Promise(done => $(id).addEventListener(type, done, { once: true }));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const query = new URLSearchParams(location.search), test = query.get('test') === '1';
const API = new URL('../api/play/', import.meta.url);
// Two lines were recorded with a man's voice.
const puppet = (id, number) => (['bus', 'station'].includes(id) ? 'papa' : number % 2 ? 'dadi' : 'mummy');

let rounds, stage, stats = null, saving = false;
let full3d = false, talker = null, near = null, resized = false;
let doing = null, redone; // the answer on the stage now, and its second showing if the flat puppets had to take over

// ---------- the stage ----------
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
  stage.title(document.body.dataset.step !== 'play');
  stage.focus(near);
  if (talker) stage.speak(talker, 'plain');
  if (doing) redone = cue('act', doing);
}
const started = click('play');
async function pickStage() {
  if (query.get('flat') === '1') return flat();
  const fonts = Promise.race([document.fonts.load('700 20px "Anek Latin"', '5'), wait(2500)]).catch(() => {});
  const under = () => (document.body.dataset.step === 'play' ? $('front').offsetHeight + $('picture').clientHeight - innerHeight : 0);
  const full = Promise.all([import('../stage.js'), fonts]).then(([m]) => m.createStage($('picture'), { calm, under }));
  try {
    const ready = await Promise.race([full, started.then(() => wait(4000)).then(() => { throw new Error('slow'); })]);
    full3d = true;
    $('picture').addEventListener('webglcontextlost', goFlat);
    return ready;
  } catch {
    full.then(late => late.dispose(), () => {});
    return flat();
  }
}
// A stage call that is missing, fails or never ends must not stop the game.
async function cue(name, ...args) {
  try {
    await Promise.race([stage[name]?.(...args), wait(6000)]);
  } catch (error) {
    console.warn(`stage.${name}`, error);
  }
}
function look(who) {
  near = who;
  stage.focus(who);
}

// Starts before the stage does, so a new size and its first picture land in the same frame.
requestAnimationFrame(function tick() {
  if (resized) stage?.resize();
  resized = false;
  if (talker) stage?.level(sound.level());
  $('tap').hidden = !talker || sound.on();
  if (stage?.struggling) goFlat();
  requestAnimationFrame(tick);
});

// The picture gets whatever height the words leave.
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--front', `${$('front').offsetHeight}px`);
  resized = true;
}).observe($('front'));
addEventListener('resize', () => { resized = true; });
// A phone's keyboard covers the bottom of the page, so the panel stands on top of it.
visualViewport?.addEventListener('resize', lift);
visualViewport?.addEventListener('scroll', lift);
function lift() {
  const { scale, height, offsetTop } = visualViewport, keys = scale > 1.05 ? 0 : innerHeight - height - offsetTop;
  document.body.classList.toggle('typing', keys > 100);
  document.documentElement.style.setProperty('--keys', `${keys > 100 ? keys : 0}px`);
}

function step(name) {
  document.body.dataset.step = name;
  $('front').inert = name !== 'play';
  stage.title(name !== 'play');
  look(null);
  resized = true;
}

// ---------- getting ready ----------
document.title = `${NAME}: what would you do?`;
document.querySelector('h1').ariaLabel = NAME;
document.querySelector('h1').append(...[...NAME].map((letter, i, all) => {
  const span = document.createElement('span');
  span.textContent = letter;
  span.style.setProperty('--i', i);
  if (letter === ' ') span.className = 'gap';
  if (i === all.length - 1) span.className = 'loose';
  return span;
}));
$('langs').append(...Object.entries(LANGS).map(([value, name], i) => {
  const label = document.createElement('label'), words = document.createElement('span');
  words.textContent = name;
  words.lang = value;
  label.append(Object.assign(document.createElement('input'), { type: 'radio', name: 'lang', value, checked: !i }), words);
  return label;
}));

// Answers are saved only when the page has said so.
function notes(words) {
  for (const note of document.querySelectorAll('.saved')) {
    note.textContent = words;
    note.hidden = false;
  }
}
if (test) notes('Test mode: nothing is saved.');
fetch(API).then(reply => reply.ok && reply.json()).then(found => {
  if (!found?.lines) return;
  stats = found;
  if (test || !found.open) return;
  saving = true;
  notes('We save your answers, language, replays and the time. No names.');
}).catch(() => {});

const loaded = fetch(new URL('rounds.json', import.meta.url)).then(async reply => {
  if (!reply.ok) throw new Error('No rounds');
  rounds = await reply.json();
});
const staged = pickStage().then(ready => { stage = ready; });
const ready = Promise.all([loaded, staged]);
ready.then(() => {
  if (document.body.dataset.step !== 'open') return;
  document.body.classList.add('ready');
  stage.title(true);
  look(null);
}).catch(() => {});

// ---------- one round ----------
const url = clip => new URL(clip.file, import.meta.url).href;
const seen = () => document.hidden && new Promise(done => document.addEventListener('visibilitychange', done, { once: true })).then(() => wait(300));
const effect = (name, ...args) => sound.on() && sound[name](...args);

function tell(words, look = '', more = '') {
  const line = $('tell');
  line.className = look;
  line.textContent = words;
  line.style.animation = 'none'; line.offsetWidth; line.style.animation = '';
  if (more) line.append(' ', Object.assign(document.createElement('small'), { textContent: more }));
}
function part(name) {
  for (const id of ['ask', 'result', 'retry']) $(id).hidden = id !== name;
  document.body.dataset.part = name;
}

async function speak(who, clip) {
  await seen();
  const buffer = await sound.load(url(clip));
  talker = who;
  stage.speak(who, 'plain');
  try {
    await sound.play(buffer, 0, buffer.duration);
  } finally {
    talker = null;
    stage.quiet();
  }
}

// Nothing about the line is on the page before the answer: no text, and no label for a screen reader.
async function listen(who, clip) {
  for (;;) {
    part('listen');
    tell('Listen.');
    $('tell').focus({ preventScroll: true });
    try {
      await Promise.all([Promise.race([sound.load(url(clip)), wait(12000).then(() => { throw new Error('slow'); })]), wait(900)]);
      return await speak(who, clip);
    } catch (error) {
      console.warn(error);
      part('retry');
      tell('This clip did not load.', '', 'Check your connection. This doesn’t count as an answer.');
      $('retry').focus();
      await click('retry');
    }
  }
}

function answer(turn, who) {
  const { round } = turn, clock = round.unit === 'clock', box = $('answer'), half = () => $('ask').elements.half.value;
  $('ask').reset();
  $('hint').textContent = '';
  $('hint').className = '';
  box.removeAttribute('aria-invalid');
  box.inputMode = clock ? 'numeric' : 'decimal';
  box.maxLength = clock ? 7 : 14;
  $('sign').hidden = round.unit !== 'rupees';
  $('unit').hidden = round.unit === 'rupees';
  $('unit').textContent = clock ? 'hours:minutes' : round.unit;
  $('half').hidden = !clock;
  $('ask').className = clock ? 'clock' : '';
  $('more').hidden = false;
  $('more').disabled = false;
  $('more').textContent = 'Play once more';
  part('ask');
  tell(round.question);
  // On a phone, focus would throw the keyboard up over the question.
  (matchMedia('(pointer: fine)').matches ? box : $('tell')).focus({ preventScroll: true });

  return new Promise(done => {
    const finish = (value, said) => {
      $('ask').onsubmit = $('unsure').onclick = $('more').onclick = $('half').onchange = box.oninput = null;
      sound.stop(); // the replay may still be talking
      box.blur();
      done({ value, said });
    };
    $('ask').onsubmit = event => {
      event.preventDefault();
      const { value, error } = clock ? readClock(box.value, half()) : readNumber(box.value);
      if (!error) return finish(value, value === null ? 'It didn’t say morning or evening' : amount(round.unit, value));
      $('hint').className = 'bad';
      $('hint').textContent = error;
      if (error === 'Morning or evening?') return $('half').querySelector('input').focus();
      box.setAttribute('aria-invalid', 'true');
      box.focus();
      box.select();
    };
    box.oninput = $('half').onchange = () => {
      box.removeAttribute('aria-invalid');
      $('hint').className = '';
      $('hint').textContent = round.unit === 'rupees' && readNumber(box.value).value !== undefined ? inWords(readNumber(box.value).value) : '';
    };
    $('unsure').onclick = () => finish(null, 'Not sure');
    $('more').onclick = async () => {
      turn.replays = 1;
      $('more').textContent = 'Playing…';
      $('more').disabled = true;
      box.focus({ preventScroll: true });
      await speak(who, round[turn.version]).catch(console.warn);
      $('more').textContent = 'Played twice';
    };
  });
}

function reveal(turn, said, last) {
  const { round, version } = turn, clip = round[version], { look, words, more } = verdict(turn), broken = version === 'broken';
  $('rail').children[$('count').dataset.at].className = look;
  effect(...(look === 'good' ? ['twang', 1.5] : ['snap']));
  $('version').hidden = false;
  $('version').className = version;
  $('version').textContent = broken ? 'This clip: the voice as it is' : 'This clip: repaired';
  $('sent').lang = $('heard').lang = round.lang;
  $('sent').replaceChildren(...parts(clip.text, [{ label: tricky(round, version), look: broken ? 'fact' : 'good' }]).map(({ text, look: mark }) => (mark ? Object.assign(document.createElement('mark'), { textContent: text, className: mark }) : text)));
  if (round.gloss && broken) $('sent').append(' ', Object.assign(document.createElement('small'), { textContent: round.gloss, lang: 'en' }));
  if (!broken) $('sent').append(' ', Object.assign(document.createElement('small'), { textContent: 'We rewrote this part', lang: 'en' }));
  $('heard').textContent = clip.heard;
  $('did').replaceChildren(Object.assign(document.createElement('mark'), { textContent: said, className: look }));
  $('next').textContent = last ? 'See your score' : 'Next';
  part('result');
  tell(words, look, more);
  $('next').focus({ preventScroll: true });
}

async function playRound(turn, i, count) {
  const { round, version } = turn, who = puppet(round.id, i);
  $('count').textContent = `Clip ${i + 1} of ${count}`;
  $('count').dataset.at = i;
  $('rail').children[i].className = 'now';
  $('version').hidden = true;
  doing = null;
  cue('unact');
  look(who);
  await listen(who, round[version]);
  const { value, said } = await answer(turn, who);
  turn.answer = value;
  part('act');
  tell(value === null ? 'You’re not sure, so nothing happens.' : `Doing it: ${said}.`);
  $('tell').focus({ preventScroll: true });
  doing = { kind: round.kind, unit: round.unit, amount: value, low: round.low, high: round.high };
  await Promise.all([cue('act', doing), wait(1400)]);
  await redone;
  await seen();
  return said;
}

// ---------- the vote ----------
// Once, and once more if it didn't arrive. The same id can't count twice. The game never waits for it.
async function vote(lang, played) {
  const body = JSON.stringify(buildVote(crypto.randomUUID(), lang, played));
  for (const pause of [0, 3000]) {
    await wait(pause);
    const reply = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => null);
    if (reply && reply.status < 500) return;
  }
}

// ---------- the whole game ----------
async function game(lang) {
  const played = deal(rounds, lang), save = saving;
  for (const { round, version } of played) sound.load(url(round[version])).catch(() => {});
  for (const bar of $('rail').children) bar.className = '';
  part('listen');
  step('play');
  for (const [i, turn] of played.entries()) {
    const said = await playRound(turn, i, played.length), last = i === played.length - 1;
    if (last && save) vote(lang, played).catch(console.warn);
    const go = click('next');
    reveal(turn, said, last);
    await go;
  }
  doing = null;
  cue('unact');
  finish(lang, played);
}

function finish(lang, played) {
  const { all, broken, repaired } = tally(played), other = Object.keys(LANGS).find(key => key !== lang);
  $('total').textContent = summary(all);
  $('split').textContent = `With the voice as it is: ${broken.fooled} of ${broken.n}. With repaired text: ${repaired.fooled} of ${repaired.n}.`;
  $('turns').replaceChildren(...played.map(turn => {
    const li = document.createElement('li'), mark = document.createElement('mark'), words = document.createElement('span'), bad = fooled(turn), rest = others(stats, turn);
    mark.textContent = tricky(turn.round, turn.version);
    mark.lang = lang;
    mark.className = bad ? 'bad' : 'good';
    words.append(`${short(turn)}, ${turn.version === 'broken' ? 'voice as it is' : 'repaired'}`);
    if (rest) words.append(' ', Object.assign(document.createElement('small'), { textContent: `${rest.fooled} of ${rest.n} other plays went wrong` }));
    li.append(mark, words);
    return li;
  }));
  $('again').onclick = () => game(lang);
  $('other').onclick = () => game(other);
  $('other').textContent = `Try ${LANGS[other]}`;
  $('share').textContent = 'Share';
  $('share').onclick = () => share(shareText(all));
  step('end');
  $('end').scrollTop = 0;
  $('total').focus({ preventScroll: true });
}

async function share(text) {
  const link = location.origin + location.pathname;
  try {
    if (navigator.share) return await navigator.share({ text, url: link });
    await navigator.clipboard.writeText(`${text} ${link}`);
    $('share').textContent = $('shared').textContent = 'Copied';
  } catch (error) {
    if (error.name !== 'AbortError') $('share').textContent = $('shared').textContent = 'Could not share';
  }
}

$('tap').onclick = () => sound.unlock().catch(() => {});
$('play').onclick = async () => {
  const button = $('play');
  button.disabled = true;
  button.textContent = 'Opening…';
  $('trouble').textContent = '';
  const unlocked = sound.unlock().then(() => true, () => false);
  try {
    await ready;
  } catch {
    $('trouble').textContent = 'The game did not load. Check your connection, then try again.';
    button.disabled = false;
    button.textContent = 'Try again';
    button.onclick = () => location.reload();
    return;
  }
  const heard = await unlocked;
  button.disabled = false;
  button.textContent = 'Play';
  if (heard) return game(document.querySelector('[name=lang]:checked').value);
  document.body.classList.add('ready');
  $('trouble').textContent = 'This browser is blocking the sound, and the game needs it. Allow sound, then press Play again.';
};
