import { KEYS, baseline, landOf, readReport, safeUrl, score } from './shape.js';

const $ = (id) => document.getElementById(id);
const el = (tag, text, className) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: className ?? '' });

const NAMES = { loudness: 'Loudness', pitch: 'Pitch', pace: 'Pace' };
const UNITS = { loudness: 'dB', pitch: 'semitones', pace: 'chars/s' };
const WORDS = { loudness: ['quieter', 'louder'], pitch: ['lower', 'higher'], pace: ['slower', 'faster'] };
const direction = (take, key) => WORDS[key][score(take, base, key) > 0 ? 1 : 0];
const fixed = (v) => (v === null ? 'not measured' : v.toFixed(1).replace('-', '−'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let report, base, reach, reportUrl, land = null;
let clip = null, repaired = false, flying = false, timer = 0, stillBroken = 0;

const takeOf = (c) => (repaired && c.after ? c.after : c.before);
const audioUrl = (take) => take.audio && safeUrl(take.audio, reportUrl);

function reason(take) {
  if (!take.odd.length) return 'Steady. In line with the rest of the recording.';
  const parts = take.odd.map((key) => {
    if (take[key] === null || !base[key]) return NAMES[key].toLowerCase();
    const off = take[key] - base[key].mid;
    return `${fixed(Math.abs(off))} ${UNITS[key]} ${WORDS[key][off > 0 ? 1 : 0]} than the median, ${Math.abs(score(take, base, key)).toFixed(1)} times the usual spread`;
  });
  return `Flagged: ${parts.join('; ')}.`;
}

function showClip() {
  const open = clip !== null;
  document.body.classList.toggle('near', open);
  $('detail').hidden = !open;
  if (!open) return;
  const c = report.clips[clip], take = takeOf(c);
  $('detail').classList.toggle('flagged', take.odd.length > 0);
  $('clip').textContent = `Clip ${clip + 1} of ${report.clips.length}`;
  $('why').textContent = (take === c.after ? 'Re-recorded. ' : '') + reason(take);
  $('text').textContent = c.text;
  $('numbers').replaceChildren(...KEYS.map((key) => {
    const box = el('div', '', take.odd.includes(key) ? 'odd' : '');
    const bar = el('div', '', 'off'), line = el('i'), dot = el('b'), at = 50 + 46 * score(take, base, key) / reach[key]; // the middle is the median
    line.style.left = `${Math.min(50, at)}%`;
    line.style.width = `${Math.abs(at - 50)}%`;
    dot.style.left = `${at}%`;
    bar.append(el('span', WORDS[key][0]), line, dot, el('span', WORDS[key][1]));
    const was = take === c.after ? `, was ${fixed(c.before[key])}` : '';
    const measure = el('dd', `${fixed(take[key])}${take[key] === null ? '' : ` ${UNITS[key]}`}${was}`);
    box.append(el('dt', NAMES[key]), measure, bar);
    return box;
  }));
  const url = audioUrl(take);
  $('audio').hidden = !url;
  $('silent').hidden = Boolean(url);
  if (!url) { $('audio').pause(); $('audio').removeAttribute('src'); }
  else if ($('audio').src !== url) $('audio').src = url;
  $('scrub').value = clip;
  $('scrub').setAttribute('aria-valuetext', `Clip ${clip + 1}, ${take.odd.length ? `flagged for ${take.odd.join(' and ')}` : 'steady'}`);
}

function stopFlying() {
  flying = false;
  clearInterval(timer);
  land?.stop();
  $('fly').setAttribute('aria-pressed', 'false');
  $('fly').textContent = 'Fly through';
}

function select(next) {
  stopFlying();
  clip = next === null ? null : Math.max(0, Math.min(report.clips.length - 1, next));
  showClip();
  layout();
  land?.goTo(clip);
}

function fly() {
  if (flying) return select(clip);
  const last = report.clips.length - 1;
  clip = clip === null || clip === last ? 0 : clip;
  showClip();
  layout();
  if (reduced) { // no camera motion: cut from one stretch to the next
    timer = setInterval(() => { const at = clip + 1; land.goTo(at); travelled(at, at === last); }, 1500);
    land.goTo(clip);
  } else land.fly(clip);
  flying = true;
  $('fly').setAttribute('aria-pressed', 'true');
  $('fly').textContent = 'Stop here';
}

function travelled(at, done) {
  if (at !== clip) { clip = at; showClip(); }
  if (done) select(at);
}

function summary() {
  const odd = report.clips.filter((c) => takeOf(c).odd.length).length;
  const fixedCount = report.clips.filter((c) => c.after).length;
  $('finding').textContent = stillBroken
    ? `Repairing, ${stillBroken} to go`
    : repaired
    ? `${fixedCount} clip${fixedCount === 1 ? '' : 's'} re-recorded. ${odd ? `${odd} still stand${odd === 1 ? 's' : ''} out.` : 'None stand out now.'}`
    : `${odd} of ${report.clips.length} clips stand${odd === 1 ? 's' : ''} out from the rest.`;
  $('next').disabled = !odd;
}

function drawStrip() {
  const n = report.clips.length;
  $('strip').setAttribute('viewBox', `0 0 ${Math.max(1, n - 1)} 1`);
  $('strip').replaceChildren(...report.clips.map((c, i) => {
    const take = takeOf(c), line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    const far = Math.max(...KEYS.map((key) => Math.abs(score(take, base, key))));
    const at = { x1: i, x2: i, y1: 1, y2: 0.96 - Math.min(far, 9) / 9 * 0.96 };
    for (const [name, value] of Object.entries(at)) line.setAttribute(name, value);
    if (take.odd.length) line.setAttribute('class', 'odd');
    return line;
  }));
}

function drawTable() {
  const table = el('table'), head = el('thead'), body = el('tbody'), top = el('tr');
  const middle = (key) => (base[key] ? `, median ${fixed(base[key].mid)}` : '');
  for (const title of ['Clip', ...KEYS.map((k) => `${NAMES[k]} (${UNITS[k]}${middle(k)})`), 'Result', 'Text', 'Audio']) {
    top.append(Object.assign(el('th', title), { scope: 'col' }));
  }
  head.append(top);
  report.clips.forEach((c, i) => {
    const take = takeOf(c), row = el('tr', '', take.odd.length ? 'odd' : ''), sound = el('td', '');
    const url = audioUrl(take);
    if (url) sound.append(Object.assign(el('audio'), { controls: true, preload: 'none', src: url }));
    else sound.textContent = 'none';
    row.append(Object.assign(el('th', i + 1), { scope: 'row' }),
      ...KEYS.map((key) => el('td', fixed(take[key]) + (take === c.after ? ` (was ${fixed(c.before[key])})` : ''))),
      el('td', (take === c.after ? 'Re-recorded. ' : '') + (take.odd.length ? reason(take) : 'Steady')), el('td', c.text, 'words'), sound);
    body.append(row);
  });
  for (const row of body.rows) [...row.cells].forEach((cell, i) => { cell.dataset.name = ['Clip', ...Object.values(NAMES), 'Result', 'Text', 'Audio'][i]; }); // phone layout
  table.append(head, body);
  $('table').replaceChildren(table);
}

function showTable(on) {
  if (on) stopFlying();
  document.body.classList.toggle('tabled', on);
  $('table').hidden = !on;
  $('asTable').setAttribute('aria-pressed', on);
  $('asTable').textContent = on ? 'Back to the land' : 'Table';
  if (on) drawTable();
  layout();
}

function setRepaired(on) {
  repaired = on;
  summary();
  drawStrip();
  showClip();
  if (document.body.classList.contains('tabled')) drawTable();
  land?.setRepaired(on, clip ?? 0);
}

function layout() {
  const dock = $('dock').offsetHeight;
  document.documentElement.style.setProperty('--dock', `${dock}px`);
  if (!land || document.body.classList.contains('tabled')) return;
  const open = clip !== null, phone = innerWidth <= 760;
  land.resize(innerWidth, innerHeight, {
    top: phone ? $('intro').offsetHeight : 0,
    left: open || phone ? 0 : Math.min(330, innerWidth * 0.22),
    right: open && !phone ? $('detail').offsetWidth + 20 : 0,
    bottom: dock + (open && phone ? $('detail').offsetHeight : 0),
  });
}

function placeLabels(labels) {
  const panel = clip !== null && innerWidth > 760 ? $('detail').getBoundingClientRect().left - 60 : Infinity, words = $('intro').getBoundingClientRect();
  const waiting = repaired ? labels.filter(({ i }) => !takeOf(report.clips[i]).odd.length && land.broken(i)).length : 0;
  if (waiting !== stillBroken) { stillBroken = waiting; summary(); }
  for (const { i, tag } of labels) {
    let p = flying || clip === null || Math.abs(i - clip) < 12 ? land.project(i) : null;
    if (p && (p.x > panel || (p.x < words.right + 60 && p.y < words.bottom + 50))) p = null; // it would sit under the words
    tag.hidden = !p;
    if (p) tag.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, calc(-100% - 18px))`;
    const c = report.clips[i], ok = !land.broken(i), shown = takeOf(c).odd.length ? takeOf(c) : c.before, small = innerWidth <= 760 && clip === null; // on a phone the whole valley only has room for numbers
    tag.classList.toggle('healed', ok);
    tag.textContent = `${i + 1}${small ? '' : ok ? ' repaired' : ` ${shown.odd.map((key) => direction(shown, key)).join(', ')}`}`;
  }
}

async function start() {
  // ?report=../out/report.json picks another file on this same site.
  const asked = new URLSearchParams(location.search).get('report') ?? 'sample.json';
  reportUrl = safeUrl(asked, location.href);
  if (!reportUrl) throw new Error('The report must be a relative path on this site');
  const reply = await fetch(reportUrl, { redirect: 'error' });
  if (!reply.ok) throw new Error(`Could not load the report (${reply.status})`);
  report = readReport(await reply.json());
  base = baseline(report.clips);
  reach = Object.fromEntries(KEYS.map((key) => [key, Math.max(5, ...report.clips.flatMap((c) => [c.before, c.after ?? c.before]).map((t) => Math.abs(score(t, base, key))))]));
  $('sample').hidden = !(report.sample || new URL(reportUrl).pathname.endsWith('/sample.json'));
  $('scrub').max = report.clips.length - 1;
  $('switch').disabled = !report.clips.some((c) => c.after);
  $('dock').hidden = false;
  summary();
  drawStrip();

  $('switch').addEventListener('change', (e) => setRepaired(e.target.value === 'after'));
  $('asTable').addEventListener('click', () => showTable($('table').hidden));
  $('fly').addEventListener('click', fly);
  $('close').addEventListener('click', () => { select(null); $('scrub').focus(); });
  $('scrub').addEventListener('input', () => select($('scrub').valueAsNumber));
  $('next').addEventListener('click', () => {
    const odd = report.clips.flatMap((c, i) => (takeOf(c).odd.length ? [i] : []));
    select(odd.find((i) => i > (clip ?? -1)) ?? odd[0]);
  });
  document.addEventListener('keydown', (e) => {
    if (document.body.classList.contains('tabled')) return;
    if (e.key === 'Escape') select(null);
    if (e.target !== document.body || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') select(clip === null ? 0 : clip + 1);
    if (e.key === 'ArrowLeft') select(clip === null ? 0 : clip - 1);
  });

  try {
    const { createLand } = await import('./land.js');
    const labels = report.clips.flatMap((c, i) => (c.before.odd.length ? [{ i, tag: el('span') }] : []));
    $('labels').append(...labels.map((l) => l.tag));
    for (const { i, tag } of labels) tag.addEventListener('click', () => select(i));
    land = createLand($('land'), {
      before: report.clips.map((c) => landOf(c.before, base)),
      after: report.clips.map((c) => landOf(c.after ?? c.before, base)),
      reduced,
      onPick(i) {
        // Seen from above, clips are only a few pixels wide, so a near miss counts as the break beside it.
        const close = clip === null ? labels.map((l) => l.i).filter((k) => land.broken(k) && Math.abs(k - i) <= 3).sort((a, b) => Math.abs(a - i) - Math.abs(b - i))[0] : undefined;
        select(close ?? i);
        if (!$('audio').hidden) $('audio').play().catch(() => {}); // the player shows its own error state
      },
      onTravel: travelled,
      onFrame: () => land && placeLabels(labels),
    });
    $('land').addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > 3) select((clip ?? -1) + Math.sign(e.deltaY)); }, { passive: true });
    $('land').addEventListener('webglcontextlost', () => { land = null; plain(); });
    addEventListener('resize', layout);
    document.fonts.ready.then(layout);
    layout();
  } catch (error) {
    console.warn('Showing the table instead of the 3D view:', error);
    plain();
  }
}

function plain() {
  stillBroken = 0;
  summary();
  showTable(true);
  $('asTable').hidden = true;
}

start().catch((error) => { $('finding').textContent = error.message; });
