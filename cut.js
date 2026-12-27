import { readWav, writeWav } from './longread.js';
import { compareWords, toWords, transcribe } from './words.js';

const STEP = 0.02; // seconds

// Quiet stretches of 0.12 s or more, longest first. The join between the secret and the line is one of them.
export function pauses({ rate, samples }) {
  const size = Math.round(rate * STEP), power = [];
  for (let at = 0; at + size <= samples.length; at += size) power.push(samples.subarray(at, at + size).reduce((sum, s) => sum + s * s, 0) / size);
  const quiet = power.reduce((a, b) => Math.max(a, b), 0) / 2000; // 33 dB below the loudest moment
  const found = [];
  for (let i = 0; i < power.length; i++) {
    if (power[i] >= quiet) continue;
    let j = i;
    while (j < power.length && power[j] < quiet) j++;
    if (i > 0 && j < power.length && j - i >= 6) found.push({ length: (j - i) * STEP, at: Math.max(i, j - 3) * STEP }); // keeps a breath before the first word
    i = j;
  }
  return found.sort((a, b) => b.length - a.length);
}

// Saaras may spell one word of a longer line differently, but nothing may be missing, extra or wrong at the join.
function fits(line, heard, language) {
  const { missed, added, changed } = compareWords(line, heard, language);
  const words = toWords(line, language);
  return !missed.length && !added.length && (!changed.length || (changed.length === 1 && words.length > 4 && changed[0][0] !== words[0]));
}

export async function findCut(wav, line, language, hear = transcribe) {
  const clip = readWav(wav), end = clip.samples.length / clip.rate;
  for (const { at } of pauses(clip).slice(0, 6)) {
    const rest = writeWav([clip.samples.subarray(Math.round(at * clip.rate))], clip.rate);
    if (fits(line, await hear(rest, language), language)) return { cut: at, end, ok: true };
  }
  return { cut: null, end, ok: false };
}
