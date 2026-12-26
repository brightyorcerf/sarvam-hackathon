// Pure data-to-shape logic. Knows nothing about Three.js or the page.
//
// Report format: what longread.js writes, plus optional fields, all paths relative to the report file:
//   report.sample   true when the numbers are made up; the page then says so
//   clip.audio      "clips/012.wav", the recording that was measured
//   clip.after      { loudness, pitch, pace, odd, audio } for the re-recorded clip; no `after` means it was kept as is

export const KEYS = ['loudness', 'pitch', 'pace'];
const FLOOR = { loudness: 0.5, pitch: 0.3, pace: 0.5 }; // same as longread.js, checked by the test
const MAX_CLIPS = 600;

export const ROAD = 1.9; // half the road's width
export const STEP = 3.7; // width of one terrace
export const STEPS = 8; // terraces above the road, and as many below it
export const RISE = 1.05;
export const LAKE = -RISE * STEPS - 0.75;

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function safeUrl(path, base) {
  if (typeof path !== 'string' || !path || /^[/\\]|:/.test(path)) return null;
  const url = new URL(path, base);
  return url.origin === new URL(base).origin ? url.href : null;
}

function readTake(raw, where) {
  const number = (key) => {
    if (!Number.isFinite(raw?.[key])) throw new Error(`${where}: ${key} is not a number`);
    return raw[key];
  };
  return {
    loudness: number('loudness'),
    pitch: raw.pitch === null ? null : number('pitch'),
    pace: number('pace'),
    odd: KEYS.filter((key) => Array.isArray(raw.odd) && raw.odd.includes(key)),
    audio: typeof raw.audio === 'string' ? raw.audio : null,
  };
}

export function readReport(raw) {
  if (!Array.isArray(raw?.clips) || !raw.clips.length) throw new Error('The report has no clips');
  if (raw.clips.length > MAX_CLIPS) throw new Error(`The report has more than ${MAX_CLIPS} clips`);
  return {
    sample: raw.sample === true,
    speaker: String(raw.speaker ?? ''),
    language: String(raw.language ?? ''),
    clips: raw.clips.map((clip, i) => ({
      text: String(clip?.text ?? ''),
      before: readTake(clip, `Clip ${i + 1}`),
      after: clip.after ? readTake(clip.after, `Clip ${i + 1}, after`) : null,
    })),
  };
}

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

// The first recording sets the reference for both views, so repairing a clip never moves its neighbours.
export function baseline(clips) {
  return Object.fromEntries(KEYS.map((key) => {
    const all = clips.map((c) => c.before[key]).filter((v) => v !== null);
    if (!all.length) return [key, null];
    const mid = median(all);
    return [key, { mid, spread: Math.max(1.4826 * median(all.map((v) => Math.abs(v - mid))), FLOOR[key]) }];
  }));
}

export const score = (take, base, key) => (take[key] === null ? 0 : (take[key] - base[key].mid) / base[key].spread);

// Loudness lifts the land, pitch bends the road, pace is the number of planted rows, a flag breaks the ground.
export const landOf = (take, base) => ({
  lift: clamp(score(take, base, 'loudness'), -9, 9) * 0.8,
  bend: clamp(score(take, base, 'pitch'), -9, 9) * 1.1,
  rows: clamp(take.pace, 1, 60),
  broken: take.odd.length ? 1 : 0,
});

export const blend = (a, b, t) => Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key], t)]));

const smooth = (lo, hi, v) => { const t = clamp((v - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t); };

const hash = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// Smooth random hills between -1 and 1, the same on every run.
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  const top = hash(i, j) * (1 - u) + hash(i + 1, j) * u, low = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return (top * (1 - v) + low * v) * 2 - 1;
}

// Ground across the road: terraces climb on the outside (d > 0) and step down to the lake on the inside.
// Every terrace has a level field and a raised rim on its downhill edge, which keeps the water in.
export function terrace(d) {
  const t = (Math.abs(d) - ROAD) / STEP;
  if (t <= 0) return 0;
  const n = Math.min(STEPS - 1, Math.floor(t + 1e-6)), f = Math.min(1, t - n);
  if (d > 0) return RISE * (n + smooth(0.8, 1, f)) + (n && f < 0.09 ? 0.3 * smooth(0.09, 0.04, f) : 0);
  return -RISE * (n + smooth(0, 0.2, f)) + (f > 0.91 ? 0.3 * smooth(0.91, 0.96, f) : 0);
}

// A landslide is narrow at the top, wanders, and spreads out at the bottom. This bends places near a broken clip to match.
function slideShape(lands, s, d) {
  const i = Math.floor(s), k = [i, i - 1, i + 1].find((n) => lands[n]?.broken > 0 && Math.abs(s - n - 0.5) < 1.5);
  if (k === undefined || lands[k - 1]?.broken || lands[k + 1]?.broken) return s;
  const g = clamp(d / (STEP * STEPS), -1, 1), far = s - k - 0.5;
  const half = 0.5 * (g > 0 ? mix(1, 0.5, g) : mix(1, 1.6, -g)) + noise(d * 0.3, k) * 0.07;
  const x = far - noise(d * 0.09, k + 30) * 0.3 * Math.min(1, Math.abs(g) * 3) * (1 - (far / 1.5) ** 2), a = Math.abs(x);
  const bent = a < half ? a / half * 0.5 : 0.5 + (a - half) / (1.5 - half);
  return mix(s, k + 0.5 + Math.sign(x) * bent, lands[k].broken);
}

// One point of the land. `s` is the place along the recording in clips (0 to n), `d` the distance from the road.
export function pointAt(lands, place, d) {
  const s = slideShape(lands, place, d);
  const last = lands.length - 1;
  const near = lands[clamp(Math.floor(s), 0, last)];
  const jag = noise(d * 0.21, 5) * 0.12 + noise(d * 0.6, 3) * 0.09;
  const edge = Math.round(s);
  const torn = Math.max(lands[clamp(edge - 1, 0, last)].broken, lands[clamp(edge, 0, last)].broken);
  const at = s + jag * torn - 0.5; // only broken ground is jagged
  const i = Math.floor(at), w = at - i;
  const a = lands[clamp(i, 0, last)], b = lands[clamp(i + 1, 0, last)];
  const k = Math.max(a.broken, b.broken);
  const t = mix(w * w * (3 - 2 * w), smooth(0.38, 0.62, w), k); // steady ground flows, broken ground steps
  const shear = mix(w * w * (3 - 2 * w), smooth(0.2, 0.8, w), k); // sideways shifts are spread wider, or they tear the ground into slabs
  const inner = mix(a.broken, b.broken, smooth(0.42, 0.58, w));
  const chasm = k * clamp(1 - Math.abs(w - 0.5) / 0.09, 0, 1) * (i >= 0 && i < last ? 1 : 0);
  const split = near.broken * clamp(1 - Math.abs((s % 1) - 0.5 - jag * 1.4) / 0.06, 0, 1) * 0.6;
  const depth = Math.max(chasm, split);
  const slope = clamp((Math.abs(d) - ROAD) / STEP, 0, STEPS) * Math.sign(d) * RISE;
  const rubble = noise(s * 5, d * 0.45) * 0.6 + noise(s * 11, d * 0.85) * 0.28;
  const sunk = inner * smooth(0.5, 0, Math.abs(s - Math.floor(s) - 0.5)) * 0.9, head = 1 - 0.75 * inner * smooth(STEP * STEPS * 0.5, STEP * STEPS, d); // hollow along the middle, level with the forest at the top
  const wide = 1 - 0.45 * smooth(0, STEP * STEPS, -d); // the lake shore moves less than the road
  return {
    y: mix(a.lift, b.lift, t) * wide * head + mix(terrace(d), slope, inner * 0.7) - depth * 3.2 + inner * rubble - sunk,
    bend: mix(a.bend, b.bend, shear) * wide,
    dry: Math.max(inner, k * clamp(1.6 - Math.abs(w - 0.5) / 0.1, 0, 1)), // cliff faces are bare on both sides
    depth,
  };
}
