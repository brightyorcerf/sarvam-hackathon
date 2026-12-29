import { broke, langOf, split } from '/split.js';

// The front page, as a printed programme. Every number and line comes from lines.json, ../langs.json and ../bugs/bugs.json.
const $ = (id) => document.getElementById(id);
const make = (tag, text, parent, className = '') => { const el = document.createElement(tag); el.textContent = text; if (className) el.className = className; if (tag === 'button') el.type = 'button'; parent?.append(el); return el; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = async (url) => { const reply = await fetch(url); if (!reply.ok) throw new Error(`${url} ${reply.status}`); return reply.json(); };
const NAMES = { range: 'Number ranges', lakh: 'Lakhs and crores', time: 'Times and dates', short: 'Short forms', unit: 'Units', minus: 'Minus signs', code: 'Codes', mixed: 'Hindi with English' };
const STATE = { wrong: 'Misread', right: 'Read right', warned: 'Misread, with a quality warning', unsteady: 'Misread only sometimes', unsure: 'Not clear', out: 'Left out: our listener wasn’t sure' };

// ---------- sound ----------
let sound, playing;
function hush() { sound?.pause(); playing?.classList.remove('on'); playing = null; }
function hear(file, button) {
  const stop = button && playing === button;
  hush();
  if (stop) return;
  $('trouble').textContent = '';
  const mine = sound = new Audio(file);
  playing = button;
  button?.classList.add('on');
  mine.onended = () => { if (sound === mine) hush(); };
  mine.play().catch((error) => { if (error.name !== 'AbortError' && sound === mine) { hush(); $('trouble').textContent = 'This clip did not play. Please try again.'; } });
}
function player(label, file, parent, look) { const button = make('button', label, parent, `play ${look}`); button.onclick = () => hear(file, button); }

// ---------- the stage ----------
// What happens if someone does exactly what the voice says. Only for bugs where that is easy to see.
const SCENES = {
  dose: { act: { kind: 'pour', unit: 'ml', amount: 510, low: 5, high: 10 }, so: 'Do what it says, and you pour 510 ml.' },
  'range-03': { act: { kind: 'wait', unit: 'minutes', amount: 3045, low: 30, high: 45 }, so: 'Do what it says, and you wait 3,045 minutes. That’s about two days.' },
  'range-07': { act: { kind: 'wait', unit: 'minutes', amount: 4050, low: 40, high: 50 }, so: 'Do what it says, and you allow 4,050 minutes. That’s nearly three days.' },
  'lakh-04': { act: { kind: 'pay', unit: 'rupees', amount: 2.5, low: 250000, high: 250000 }, so: 'Do what it says, and you pay ₹2.50, not ₹2.5 lakh.' },
  'time-06': { act: { kind: 'board', unit: 'clock', amount: 1070, low: 350, high: 350 }, so: 'It never says morning. Come in the evening, and the bus left 12 hours ago.' },
};
let stage, building, full3d, acting, seen = true, turn = 0;
const flat = async () => (await import('/flat.js')).createStage($('stage'), { calm });
async function goFlat() {
  if (!full3d) return;
  full3d = false;
  const old = stage;
  stage = await flat();
  old.dispose();
  if (acting) stage.act(acting); // the scene starts again, or the swap would leave idle puppets
}
function build() {
  // The signs are painted into the picture, so their font has to be here first. After 2.5 seconds any font will do.
  const font = Promise.race([document.fonts.load('700 20px "Anek Latin"', '5'), new Promise((done) => setTimeout(done, 2500))]).catch(() => {});
  return building ??= Promise.all([import('/stage.js'), font]).then(([m]) => m.createStage($('stage'), { calm }))
    .then((ready) => { full3d = true; $('stage').querySelector('canvas').addEventListener('webglcontextlost', goFlat); return ready; }, flat)
    .then((ready) => { stage = ready; stage.pause?.(!seen); });
}
new IntersectionObserver(([e]) => { seen = e.isIntersecting; stage?.pause?.(!seen); }).observe($('stage'));
new ResizeObserver(() => stage?.resize()).observe($('stage'));
setInterval(() => { if (seen && stage?.struggling) goFlat(); }, 1000);

function differ(el, text, other) {
  const [before, part, after] = split(text, other);
  el.replaceChildren(`${before} `, make('mark', part), ` ${after}`);
}

// The lower line starts as the app's own words. When the voice reaches the fact, it slips.
let slipping;
function slip(clip, then) {
  clearTimeout(slipping);
  const said = $('said'), [before] = split(clip.sent, clip.said), started = sound;
  const swap = () => { differ(said, clip.said, clip.sent); said.classList.remove('waiting'); then(); };
  if (calm) return swap();
  differ(said, clip.sent, clip.said);
  said.classList.add('waiting');
  const at = () => (Number.isFinite(started.duration) ? started.duration : 2.5) * 1000 * Math.min(0.7, before.length / clip.sent.length) + 250;
  if (started.duration) slipping = setTimeout(swap, at());
  else { slipping = setTimeout(swap, 2500); started.onloadedmetadata = () => { if (started !== sound) return; clearTimeout(slipping); slipping = setTimeout(swap, at()); }; }
}
async function show(id, clip) {
  const mine = ++turn, scene = SCENES[id];
  differ($('sent'), clip.sent, clip.said);
  for (const p of [$('sent'), $('said')]) p.lang = langOf(clip.lang);
  hear(clip.file, null);
  slip(clip, () => { $('so').textContent = `${scene.so} ${clip.note}`; $('heard').textContent = `The app sends: ${clip.sent} The voice says: ${clip.said}`; });
  await build().catch(() => {}); // without any stage, the still picture and the words remain
  if (mine !== turn || !stage) return;
  $('stage').classList.add('live');
  acting = scene.act;
  stage.act(acting);
}
function watch(id, clip, parent) {
  if (!SCENES[id]) return;
  make('button', 'Watch someone do what it says', parent, 'link watch').onclick = () => { $('card').close(); $('scene').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); show(id, clip); };
}

// ---------- one line, opened ----------
function open(title, fill) {
  const box = $('card-in');
  box.replaceChildren();
  const top = make('div', '', box);
  top.id = 'card-top';
  make('h2', title, top).id = 'card-title';
  const close = make('button', '✕', top, 'close');
  close.ariaLabel = 'Close';
  close.onclick = () => $('card').close();
  fill(box);
  $('card').showModal();
  $('card').scrollTop = 0;
}
$('card').onclose = () => { if ($('card').contains(playing)) hush(); };
$('card').onclick = (e) => { if (e.target === $('card')) $('card').close(); };
// rows: [label, text] pairs. other: what the last one should have matched, when it went wrong.
function side(parent, lang, rows, clip, bad, other) {
  const box = make('div', '', parent, 'side');
  rows.forEach(([label, text], i) => {
    make('b', label, box);
    const p = make('p', text, box, bad ? 'bad' : '');
    p.lang = langOf(lang);
    if (other && i === rows.length - 1) differ(p, text, other);
  });
  if (clip?.[1]) player(...clip, box, bad ? 'bad' : 'good');
  return box;
}
const heroClip = (l) => ({ sent: l.typed.text, said: l.typed.said, file: l.typed.file, lang: l.lang, note: '' });
const older = (state) => `The older voice, bulbul:v3: ${{ right: 'read right', wrong: 'misread too', unsure: 'not clear' }[state]}`;
function openLine(l) {
  open(STATE[l.state], (box) => {
    const pair = make('div', '', box, 'pair'), bad = ['wrong', 'warned', 'unsteady'].includes(l.state);
    side(pair, l.lang, [['App sent', l.typed.text], ['Voice said', l.typed.said]], [bad ? 'Hear the mistake' : 'Hear it', l.typed.file], bad, bad && l.typed.text);
    side(pair, l.lang, [['Spelled out', l.spelled.text], ['Voice said', l.spelled.said]], ['Hear it spelled out', l.spelled.file]);
    if (l.v3) side(make('div', '', box, 'more'), l.lang, [[older(l.v3.state), l.v3.said]], ['Hear the older voice', l.v3.file], l.v3.state === 'wrong');
    if (l.fix) { const fix = make('div', '', box, 'more'); make('b', 'What to fix', fix); make('p', l.fix, fix, 'ask'); }
    watch(l.id, heroClip(l), box);
    make('p', `Request ID ${l.typed.id}`, box, 'ids');
  });
}

// ---------- the sections ----------
function wall({ lines, fixes }) {
  const wrong = (list) => list.filter((l) => l.state === 'wrong').length, rank = ['wrong', 'warned', 'unsteady', 'out', 'right'];
  const groups = [...new Set(lines.map((l) => l.group))].map((g) => [g, lines.filter((l) => l.group === g)]), slips = [];
  for (const [group, list] of groups.sort((a, b) => wrong(b[1]) - wrong(a[1]))) {
    const row = make('div', '', $('lines'), 'group'), head = make('h3', NAMES[group] ?? group, row);
    make('small', wrong(list) ? `${wrong(list)} of ${list.filter((l) => l.state !== 'out').length} misread` : 'none misread', head);
    const ul = make('ul', '', row);
    for (const l of list.sort((a, b) => rank.indexOf(a.state) - rank.indexOf(b.state))) {
      const li = make('li', '', ul), slip = make('button', '', li, 'slip');
      slip.dataset.state = l.state;
      make('span', l.typed.text, slip).lang = langOf(l.lang);
      slip.ariaLabel = `${STATE[l.state]}: ${l.typed.text}`;
      slip.onclick = () => openLine(l);
      slips.push([l, li]);
    }
  }
  const kinds = [['', 'All', () => true], ['wrong', 'Misread', (l) => l.state === 'wrong'], ['right', 'Read right', (l) => l.state === 'right'], ['other', 'Other', (l) => !['wrong', 'right'].includes(l.state)]];
  for (const [value, name, test] of kinds) {
    const label = make('label', '', $('by-state')), input = make('input', '', label);
    Object.assign(input, { type: 'radio', name: 'state', value, checked: !value });
    make('span', `${name} ${lines.filter(test).length}`, label);
  }
  $('filters').onchange = () => {
    const picked = (name) => $('filters').querySelector(`[name=${name}]:checked`).value, test = kinds.find((k) => k[0] === picked('state'))[2], lang = picked('lang');
    for (const [l, li] of slips) li.hidden = !test(l) || !!(lang && l.lang !== lang);
    for (const row of $('lines').children) row.hidden = !row.querySelector('li:not([hidden])');
    $('none').hidden = slips.some(([, li]) => !li.hidden);
  };

  for (const fix of [...fixes].sort((a, b) => b.lines.length - a.lines.length)) {
    const hit = fix.lines.map((id) => lines.find((l) => l.id === id)), li = make('li', '', $('fix-list')), right = hit.filter((l) => l.v3.state === 'right').length;
    make('small', hit.length === 1 ? 'line' : 'lines', make('p', hit.length, li, 'count'));
    const middle = make('div', '', li);
    make('p', fix.ask, middle, 'ask');
    const links = make('div', '', middle, 'hits');
    for (const l of hit) {
      // Only the part that broke, or all of it when there is no short part to show.
      const b = make('button', l.typed.text.match(/₹[\d.,-]*\dL?|\d+-\d+ [^\s.]+|\d+:\d+ [AP]M|\d+ ?L|रु\. \d+|\S+ (Rd|tab)\./)?.[0] ?? l.typed.text, links, 'link');
      b.ariaLabel = `Open: ${l.typed.text}`;
      b.onclick = () => openLine(l);
    }
    make('p', right === hit.length ? 'The older voice already reads all of these right.' : right ? `The older voice already reads ${right} of these ${hit.length} right.` : 'The older voice doesn’t read these right either.', li);
  }
}

function languages({ languages: langs, triggers, cells }) {
  const traps = triggers.filter((t) => !t.control), tried = traps.flatMap((t) => langs.map((l) => cells[t.id]?.[l.code])).filter(Boolean), wrong = tried.filter((c) => c.state === 'wrong');
  $('lang-wrong').textContent = wrong.length;
  $('lang-all').textContent = tried.length;
  $('lang-lead').textContent = `We tried ${traps.length} common patterns, such as “5-10 ml” and “O-”, in ${langs.length} languages. ${wrong.length} of ${tried.length} came out wrong${wrong.every((c) => c.spelledState === 'right') ? ', and every one of those came out right when spelled out' : ''}.`;
  $('lang-note').textContent = `Each mistake came out in two recordings out of two. The last ${triggers.length - traps.length} columns are ordinary text, to show what works. Code judged these from transcripts, and nobody has listened to them all. “One by two” can mean a half in casual speech, so that column is the weakest. Pick any block to hear it.`;
  const url = (f) => f && new URL(f, new URL('/langs.json', location)).href;
  const openCell = (lang, c) => open(`${lang.name}: ${STATE[c.state].toLowerCase()}`, (box) => {
    const pair = make('div', '', box, 'pair'), bad = ['wrong', 'unsteady'].includes(c.state);
    side(pair, lang.code, [['App sent', c.typed], ['Voice said', c.said]], [bad ? 'Hear the mistake' : 'Hear it', url(c.bad ?? c.good)], bad, bad && c.typed);
    if (c.spelled) side(pair, lang.code, [['Spelled out', c.spelled]], ['Hear it spelled out', c.bad && url(c.good)]);
    if (c.english) { const more = make('div', '', box, 'more'); make('b', 'In English', more); make('p', c.english, more); }
    const v3 = c.older?.v3;
    if (v3) side(make('div', '', box, 'more'), lang.code, [[older(v3.state), v3.said], ...(v3.english ? [['In English', v3.english]] : [])], ['Hear the older voice', url(v3.audio)], v3.state === 'wrong');
    make('p', [c.takes && `Misread in ${c.wrong} of ${c.takes} ${c.takes === 1 ? 'recording' : 'recordings'}.`, v3 && 'The older voice was recorded once.', c.ids?.length && `Request ID ${c.ids[0]}`].filter(Boolean).join(' '), box, 'ids');
  });
  const draw = (old) => {
    const table = document.createElement('table'), head = make('tr', '', make('thead', '', table)), body = make('tbody', '', table), used = new Set();
    make('td', '', head);
    for (const t of triggers) { const th = make('th', t.text, head); th.scope = 'col'; make('small', t.label, th); if (t.control) th.className = 'control'; }
    for (const lang of langs) {
      const row = make('tr', '', body), th = make('th', '', row);
      th.scope = 'row';
      make('span', lang.native ?? lang.name, th).lang = langOf(lang.code);
      if (lang.native && lang.native !== lang.name) make('small', lang.name, th);
      for (const t of triggers) {
        const c = cells[t.id]?.[lang.code], state = old ? c?.older?.v3?.state : c?.state, b = make(state ? 'button' : 'span', '', make('td', '', row), 'cell');
        used.add(state ?? 'gap');
        if (!state) { b.classList.add('gap'); make('span', 'Not tested', b, 'unseen'); continue; }
        b.dataset.state = state;
        b.ariaLabel = `${lang.name}, ${t.text}: ${STATE[state]}`;
        // The words it said, in its own script. They are the texture up close, and the button's label says the rest.
        const words = make('span', split(old ? c.older.v3.said : c.said, c.typed)[1], b);
        words.lang = langOf(lang.code);
        words.ariaHidden = 'true';
        b.onclick = () => openCell(lang, c);
      }
    }
    // The arrow keys walk the table, so 110 blocks are not 110 presses of Tab.
    table.onkeydown = (e) => {
      const td = e.target.closest('td'), step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
      if (!td || !step) return;
      const next = body.rows[td.parentNode.rowIndex - 1 + step[0]]?.cells[td.cellIndex + step[1]]?.querySelector('button');
      if (next) { e.preventDefault(); next.focus(); }
    };
    $('grid').replaceChildren(table);
    $('v3-note').hidden = !old;
    $('key').replaceChildren(...[['right', 'read right'], ['wrong', 'misread'], ['unsure', 'only sometimes, or not clear'], ['gap', 'not tested']].filter(([k]) => used.has(k) || (k === 'unsure' && used.has('unsteady'))).map(([k, text]) => { const el = make('span', text, null); el.dataset.state = k; return el; }));
  };
  draw(false);
  $('by-voice').hidden = !triggers.some((t) => langs.some((l) => cells[t.id]?.[l.code]?.older?.v3));
  $('by-voice').onchange = (e) => draw(!!e.target.value);
  $('languages').hidden = false;
}

const person = (bug) => (bug.heardBy ?? 'person') === 'person'; // the first eight have no heardBy, and a person heard them all
const bugClip = (bug) => ({ sent: bug.request.text, said: bug.heard, file: `/bugs/${bug.bad}`, lang: bug.request.language_code, note: `This one is from our bug hunt, wrong in ${bug.often}.` });
// Top of the bill. All three are high harm.
const LEADS = ['half-dose', 'blood', 'debit'];
function bugs(list) {
  const rank = ['high', 'medium', 'low'], byEar = list.filter(person).length, ours = list.filter((b) => b.ours).length;
  $('bug-count').textContent = list.length;
  $('bug-note').textContent = [
    'Each has the exact request to repeat it. Where a fix worked, you can hear it beside the mistake.',
    byEar === list.length ? 'A person heard every one.' : `A person heard ${byEar} of them. The rest were checked by code from transcripts, and nobody has listened to them yet.`,
    ours ? `For ${ours} of them, we found no earlier report.` : '',
  ].join(' ');
  const order = (b) => (LEADS.includes(b.id) ? LEADS.indexOf(b.id) - 10 : rank.indexOf(b.harm));
  for (const bug of [...list].sort((a, b) => order(a) - order(b))) {
    const star = LEADS.includes(bug.id), row = make('article', '', $('bug-list'), star ? 'bug star' : 'bug'), lang = bug.request.language_code, code = langOf(lang);
    const about = make('div', '', row, 'about');
    make('h3', bug.title, about);
    const meta = make('p', '', about, 'meta');
    make('span', `${bug.harm[0].toUpperCase()}${bug.harm.slice(1)} harm`, meta, bug.harm);
    meta.append(`. Wrong in ${bug.often}. ${person(bug) ? 'Heard by a person.' : 'Checked by code only.'}`);
    if (bug.note) make('p', bug.note, about, 'meta');
    if (bug.first) { const credit = make('p', `${bug.credit ?? 'Another beta tester reported this first.'} First: `, about, 'meta'); make('a', bug.first[0], credit).href = bug.first[1]; } else if (bug.ours) make('p', 'We found no earlier report of this.', about, 'meta ours');
    const [sent, said] = broke(bug);
    const part = (label, big, full, clip, look) => {
      const box = make('div', '', row, `part ${look}`);
      make('b', label, box);
      make('p', big, box, big.length < 4 ? 'big short' : 'big').lang = code;
      if (full) make('p', full, box, 'full').lang = code;
      if (clip) player(...clip, box, look);
    };
    part('The app sends', sent, bug.request.text, null, 'app');
    part('The voice says', said, bug.heard, ['Hear the mistake', `/bugs/${bug.bad}`], 'bad');
    part(bug.fix ? 'Write this instead' : 'No tested fix yet', bug.fix ?? bug.weak, '', bug.good && [bug.fix ? 'Hear the fix' : 'Hear a normal version', `/bugs/${bug.good}`], 'good');
    const more = make('details', '', row);
    make('summary', 'Why it matters, and what to change', more);
    make('p', bug.why, more);
    make('p', bug.ask, more, 'ask');
    if (bug.control) make('p', `The normal version went wrong in ${bug.control}.`, more);
    make('a', 'Exact request and request IDs', make('p', '', more)).href = `/bugs/#${bug.id}`;
    watch(bug.id, bugClip(bug), more);
  }
  const rest = [...$('bug-list').children].slice(8), all = $('more-bugs');
  for (const row of rest) row.hidden = true;
  all.hidden = !rest.length;
  all.textContent = `Show all ${list.length} mistakes`;
  all.onclick = () => { for (const row of rest) row.hidden = false; all.hidden = true; rest[0].querySelector('button').focus(); };
  $('bugs').hidden = false;
}

// ---------- the other nine scripts, only when someone gets near them ----------
new IntersectionObserver(([e], me) => {
  if (!e.isIntersecting) return;
  me.disconnect();
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = `https://fonts.googleapis.com/css2?${['Bangla', 'Tamil', 'Telugu', 'Gujarati', 'Kannada', 'Malayalam', 'Odia', 'Gurmukhi'].map((s) => `family=Anek+${s}:wdth,wght@75..125,400..800`).join('&')}&display=swap`;
  document.head.append(css);
}).observe(document.querySelector('main'));

// ---------- start ----------
const [site, langs, found] = await Promise.allSettled([load('/home/lines.json'), load('/langs.json'), load('/bugs/bugs.json')]);
const shows = [], dose = found.value?.find((b) => b.id === 'dose');
if (dose) shows.push(['dose', bugClip(dose)]);
if (site.value) {
  for (const el of document.querySelectorAll('[data-n]')) el.textContent = site.value.counts[el.dataset.n];
  wall(site.value);
  for (const id of ['range-03', 'lakh-04', 'time-06']) shows.push([id, heroClip(site.value.lines.find((l) => l.id === id))]);
} else $('trouble').textContent = 'The results did not load. Please refresh the page.';
let next = 0;
$('go').onclick = () => { if (!shows.length) return; show(...shows[next++ % shows.length]); $('go').textContent = 'Hear the next one'; };
$('go').onpointerenter = () => import('/stage.js').catch(() => {}); // a head start: the set itself is built on the click
if (langs.value) languages(langs.value);
if (found.value) bugs(found.value);
// The browser looked for the section in the address before the lists above it were here. Late fonts then move it once more.
const land = () => document.getElementById(location.hash.slice(1))?.scrollIntoView();
land();
document.fonts.ready.then(land);
