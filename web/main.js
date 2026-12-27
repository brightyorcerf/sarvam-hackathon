import * as sound from './sound.js';
import { createStage as createFlat, portrait } from './flat.js';
import { nameOf, SECRETS, playable, choices, takeFor, shouldPoint, reactions, question, shareText } from './rules.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(done => setTimeout(done, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const step = name => {
  document.body.dataset.step = name;
  $('show').inert = $('front').inert = name === 'end'; // hidden behind the card, so keep the keyboard out too
};

let episode, lines, stage, picks, directed, cuts, ownSecrets = false;
let full3d = false;
let running = null; // stops whatever part of the show is playing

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
document.querySelector('#end .faces').append(portrait('mummy', 'sad', 1), portrait('dadi', 'fear', 0), portrait('papa', 'proud', -1));

const clip = async take => take.buffer ?? sound.load(take.file);
const warm = takes => takes.forEach(take => take && clip(take).catch(() => {}));

async function loadEpisode() {
  const reply = await fetch('episode.json');
  if (!reply.ok) throw new Error('No episode');
  episode = await reply.json();
  lines = playable(episode);
  const words = episode.title.split(' '), third = Math.ceil(words.length / 3);
  document.querySelector('h1').replaceChildren(...[0, 1, 2].filter(i => words[i * third]).map(i => {
    const row = document.createElement('span');
    row.textContent = `${words.slice(i * third, (i + 1) * third).join(' ')} `;
    return row;
  }));
  document.querySelector('#end h2').textContent = episode.ending ?? 'Everybody was lying.';
  warm(lines.slice(0, 2).map(line => line.takes.base));
}
const loaded = loadEpisode();
loaded.catch(() => {});
const staged = pickStage().then(ready => { stage = ready; });
staged.catch(() => {});

// The listening test opens when its clips are ready.
fetch('listen/pairs.json').then(reply => { $('test').hidden = !reply.ok; }, () => {});
fetch('/api/secret').then(reply => { ownSecrets = reply.status === 200; }, () => {});

// ---------- playing ----------
const STOPPED = Symbol('stopped');

// Runs a piece of the show. True if it was stopped on the way.
async function show(piece) {
  const mine = running = new AbortController();
  const stopped = new Promise((_, stop) => mine.signal.addEventListener('abort', () => stop(STOPPED)));
  stopped.catch(() => {});
  try {
    await piece(promise => Promise.race([stopped, promise]));
    return false;
  } catch (error) {
    if (error !== STOPPED) throw error;
    return true;
  } finally {
    running = null;
  }
}
function stopShow() {
  if (!running) return;
  sound.stop();
  running.abort();
  running = null;
  $('nudge').classList.remove('on');
}

function caption(line, words = line, secret = false) {
  $('front').classList.toggle('secret', secret);
  $('caption').classList.toggle('on', Boolean(words));
  if (!words) return;
  $('caption').dataset.who = line.who;
  const [name, said, means] = $('caption').children;
  name.textContent = secret ? `What ${nameOf(line)} is thinking` : nameOf(line);
  said.textContent = words.roman;
  means.textContent = words.english;
}

async function hear(take, from, to, secret) {
  const mine = running;
  // If a file never arrives, the captions carry on without it.
  const buffer = await Promise.race([clip(take), wait(6000)]).catch(() => {});
  if (running !== mine) return;
  $('lost').hidden = Boolean(buffer);
  await (buffer ? sound.play(buffer, from, to, secret) : wait((to - from) * 1000));
}

async function say(line, take, live) {
  stage.focus(line.who);
  caption(line);
  stage.speak(line.who, take.mood ?? 'plain');
  await live(hear(take, take.cut, take.end));
  stage.quiet();
}

// The punchline: the same recording from its start, with an echo, while the picture goes grey.
async function confess(line, take, live) {
  await live(wait(300));
  stage.secret(line.who);
  caption(line, take.secret, true);
  await live(hear(take, 0, take.cut, true));
  stage.secret(null);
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

async function react(index, take, live) {
  const faces = reactions(lines, index, take);
  for (const [i, who] of faces.entries()) {
    stage.focus(who);
    sound.sting(i * 3);
    if (i) sound.thunder();
    await live(wait(i ? 620 : 420));
  }
  if (!faces.length) await live(wait(250)); // room to laugh
}

// ---------- asking ----------
// Fills the apron with choices and waits for one.
function ask({ title, why, options = [], plain, long }) {
  const box = $('ask');
  caption();
  $('director').hidden = $('caption').hidden = true;
  box.hidden = false;
  box.replaceChildren();
  const make = (tag, text, parent, className = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = className;
    parent.append(el);
    return el;
  };
  make('h2', title, box).setAttribute('role', 'status');
  if (why) make('p', why, box, 'why').setAttribute('role', 'status');
  return new Promise(answer => {
    const row = make('div', '', box, long ? 'row long' : 'row');
    const button = (option, parent, className = '') => {
      const el = make('button', option.label, parent, `${className} ${option.look ?? ''}`);
      el.type = 'button';
      el.disabled = Boolean(option.off);
      if (option.more) make('small', option.more, el);
      el.onclick = () => answer(option.value);
    };
    options.forEach(option => button(option, row));
    if (plain) button(plain, box, 'plain');
    box.onkeydown = event => { if (event.key === 'Escape' && plain) answer(plain.value); };
    box.querySelector('button:enabled')?.focus({ focusVisible: false });
  });
}
function closeAsk() {
  $('ask').hidden = true;
  $('director').hidden = $('caption').hidden = false;
}

// Folded, the note only says what kind of secret it holds. It opens after the line, because the secret is the punchline.
function showNote(line, { name, take }, open) {
  const [title, roman, english] = $('note').children;
  title.textContent = open ? `${nameOf(line)}'s secret` : `For ${nameOf(line)}`;
  roman.textContent = open ? take.secret.roman : SECRETS[name] ?? 'Your secret';
  english.textContent = open ? take.secret.english : '';
  $('note').className = open ? 'small' : 'folded';
  $('note').hidden = false;
}

// ---------- a secret the player writes ----------
const READY_MADE = { label: 'Use a ready-made secret', value: null };
async function writeSecret(line) {
  const name = nameOf(line);
  let trouble = '', secret = '';
  for (;;) {
    const back = ask({ title: `What is ${name} hiding?`, why: trouble || 'Write it in any language.', plain: READY_MADE });
    const form = document.createElement('form'), input = document.createElement('input'), send = document.createElement('button');
    form.className = 'row';
    Object.assign(input, { maxLength: 120, required: true, value: secret, placeholder: 'I broke the TV', ariaLabel: `${name}'s secret` });
    send.className = 'main';
    send.textContent = 'Slip it in';
    form.append(input, send);
    $('ask').querySelector('.row').replaceWith(form);
    input.focus();
    secret = await Promise.race([back, new Promise(done => {
      form.onsubmit = event => { event.preventDefault(); if (input.value.trim()) done(input.value.trim()); };
    })]);
    if (!secret) return null;

    const request = new AbortController();
    const leave = ask({ title: `${name} is rehearsing…`, why: 'A new secret takes a few seconds.', plain: READY_MADE });
    const slow = setTimeout(() => { $('ask').querySelector('.why').textContent = 'Still rehearsing. This one is a big secret.'; }, 7000);
    const late = setTimeout(() => request.abort(), 45000);
    try {
      const take = await Promise.race([leave, fetchTake(line, secret, request.signal)]);
      return take && { name: 'own', take };
    } catch (error) {
      trouble = error.friendly ?? `${name} forgot the line. Send it again, or use a ready-made secret.`;
    } finally {
      clearTimeout(slow);
      clearTimeout(late);
      request.abort();
    }
  }
}
async function fetchTake(line, secret, signal) {
  const reply = await fetch('/api/secret', {
    method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lineId: line.id, who: line.who, secret }),
  });
  const { error, wav, cut, end, mood, secret: words } = await reply.json();
  // The server says in plain words why: refused, too many today, or a muddled take.
  if (!reply.ok) throw Object.assign(new Error(`secret: ${reply.status}`), { friendly: error });
  const buffer = await sound.decode(Uint8Array.from(atob(wav), c => c.charCodeAt(0)).buffer);
  return { buffer, cut, end, mood, secret: words };
}

// ---------- directing ----------
// Everyone has just flopped. True if the scene should pick up from this line again.
async function direct(line) {
  const name = nameOf(line);
  for (;;) {
    const options = choices(line).map(value => ({ label: SECRETS[value], value }));
    if (ownSecrets) options.push({ label: 'Write your own', value: 'own' });
    const choice = await ask({ title: `Give ${name} a secret`, options, plain: { label: 'No change, carry on', value: null } });
    const picked = choice === 'own' ? await writeSecret(line) : choice && { name: choice, take: line.takes[choice] };
    if (choice === 'own' && !picked) continue;
    closeAsk();
    if (!picked) {
      sound.twang(1.5);
      await stage.action();
      return true;
    }

    directed.add(line.who);
    $('cut').disabled = true;
    showNote(line, picked);
    await stage.note(line.who);
    $('note').hidden = true;
    sound.twang(1.5);
    await stage.action();
    $('cut').disabled = false;
    const stopped = await show(async live => {
      await say(line, picked.take, live);
      await confess(line, picked.take, live);
    });
    if (stopped) await flop();
    else showNote(line, picked, true);

    const next = stopped ? 'more' : await ask({
      title: 'Same words. Different secret.',
      options: [{ label: 'Keep it', value: 'keep', look: 'main' }, { label: 'Try another', value: 'more' }],
      plain: { label: 'Go back to the original', value: 'drop' },
    });
    $('note').hidden = true;
    if (next === 'more') continue;
    if (next === 'keep') picks[line.id] = picked;
    else delete picks[line.id];
    closeAsk();
    return false;
  }
}

async function flop() {
  $('front').classList.remove('secret');
  $('cut').classList.add('hit');
  sound.twang(0.6);
  sound.twang(0.45, 0.07);
  sound.clap(0.17); // both stages shut the clapperboard at this moment
  await stage.cut();
  $('cut').classList.remove('hit');
}

function point() {
  $('nudge').textContent = 'Everyone has a secret. Press CUT! and change it.';
  $('nudge').classList.add('on');
  setTimeout(() => $('nudge').classList.remove('on'), 5200);
}

$('tap').onclick = () => sound.unlock().catch(() => {});
$('cut').onclick = $('skip').onclick = stopShow;
addEventListener('keydown', event => {
  if (event.code !== 'Space' || document.body.dataset.step !== 'play' || !running) return;
  event.preventDefault();
  if (!event.repeat) stopShow();
});

// ---------- the whole show ----------
async function playEpisode() {
  for (const [i, line] of lines.entries()) {
    warm([lines[i + 1]?.takes.base, ...choices(line).map(name => line.takes[name])]);
    if (shouldPoint(i, cuts)) point();
    for (let again = true; again;) {
      const take = takeFor(line, picks);
      again = await show(async live => {
        await say(line, take, live);
        await confess(line, take, live);
        await react(i, take, live);
      });
      if (again) {
        cuts++;
        await flop();
        again = await direct(line);
      }
    }
  }
}

async function guess() {
  const q = question(lines, picks, directed, episode.quiz);
  if (!q) return;
  const { line, take } = q, name = nameOf(line);
  const options = q.options.map((secret, value) => ({ label: secret.roman, more: secret.english, value }));
  step('quiz');
  await chapter('One more secret. Just listen.');
  let answer;
  do {
    closeAsk();
    // A plain face, so only the voice gives it away.
    await show(live => say(line, { ...take, mood: 'plain' }, live));
    answer = await ask({ title: q.text, options, long: true, plain: { label: 'Hear it again', value: 'again' } });
  } while (answer === 'again');
  closeAsk();
  await show(live => confess(line, take, live));
  const right = answer === q.answer;
  if (right) sound.twang(1.5); else sound.thunder();
  await ask({
    title: right ? `Caught! ${name} can't fool you.` : `${name} fooled you.`,
    options: options.map((option, i) => ({ ...option, off: true, look: String(i === q.answer) })),
    long: true, plain: { label: Object.keys(picks).length ? 'Watch your version' : 'The end', look: 'go' },
  });
  closeAsk();
}

async function chapter(text) {
  caption();
  stage.focus(null);
  $('chapter').textContent = text;
  $('chapter').hidden = false;
  sound.sting();
  await show(live => live(wait(1100)));
  $('chapter').hidden = true;
}

// The whole episode once more, as the player directed it.
async function playVersion() {
  step('version');
  warm(lines.map(line => takeFor(line, picks)));
  await chapter('Your version');
  $('skip').hidden = false;
  await show(async live => {
    for (const line of lines) {
      const take = takeFor(line, picks);
      await say(line, take, live);
      await confess(line, take, live);
      await live(wait(250));
    }
    stage.focus(null);
    sound.sting(5);
    sound.thunder();
    await live(wait(1100));
  });
  stage.secret(null);
  stage.quiet();
  $('skip').hidden = true;
}

async function start() {
  picks = {};
  directed = new Set();
  cuts = 0;
  caption();
  step('play');
  stage.focus(null);
  sound.sting();
  sound.thunder();
  await wait(700);
  await playEpisode();
  await guess();
  if (Object.keys(picks).length) await playVersion();
  $('again').textContent = cuts ? 'Direct it again' : 'Now you direct';
  if (ownSecrets) $('made').textContent = "These voices are AI, made with Sarvam's latest TTS model. All were recorded in advance, except secrets you type.";
  $('shared').textContent = '';
  step('end');
  $('share').focus({ focusVisible: false });
}

$('play').onclick = async () => {
  const button = $('play');
  button.disabled = true;
  button.textContent = 'Opening…';
  try {
    await sound.unlock();
    await loaded;
    const heard = Promise.race([clip(lines[0].takes.base), wait(15000).then(() => { throw new Error('No sound file'); })]);
    await Promise.all([staged, heard]);
  } catch {
    $('trouble').textContent = 'The sound will not play. Check your connection, then try again.';
    button.disabled = false;
    button.textContent = 'Try again';
    button.onclick = () => location.reload();
    return;
  }
  start();
};
$('again').onclick = start;

$('share').onclick = async () => {
  const text = shareText(lines, picks, episode.hook), url = location.origin + location.pathname;
  try {
    if (navigator.share) return await navigator.share({ title: 'CUT!', text, url });
  } catch (error) {
    if (error.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    $('shared').textContent = 'Copied. Paste it in the family group.';
  } catch {
    $('shared').textContent = url;
  }
};
