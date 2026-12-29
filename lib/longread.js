import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const LIMIT = 500; // characters per request, set by the API
const HEADER = 44;

export function splitScript(text, limit = LIMIT) {
  const parts = [];
  let part = '';
  const add = (piece) => {
    if (part && (part + piece).trimEnd().length > limit) {
      parts.push(part.trim());
      part = '';
    }
    part += piece;
  };
  for (const { segment } of new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)) {
    if (segment.trimEnd().length <= limit) add(segment);
    else for (const word of segment.match(/\S+\s*/g)) {
      if (word.trimEnd().length > limit) throw new Error(`One word is longer than ${limit} characters`);
      add(word);
    }
  }
  if (part.trim()) parts.push(part.trim());
  return parts.filter(Boolean);
}

export function readWav(buf) {
  if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WAVE') throw new Error('Not a WAV file');
  let rate;
  for (let at = 12; at + 8 <= buf.length;) {
    const id = buf.toString('latin1', at, at + 4);
    const size = buf.readUInt32LE(at + 4);
    if (id === 'fmt ') {
      if (buf.readUInt16LE(at + 8) !== 1 || buf.readUInt16LE(at + 10) !== 1 || buf.readUInt16LE(at + 22) !== 16) {
        throw new Error('Expected 16-bit mono PCM');
      }
      rate = buf.readUInt32LE(at + 12);
    }
    if (id === 'data') {
      const pcm = buf.subarray(at + 8, Math.min(at + 8 + size, buf.length)); // streamed WAVs can overstate the size
      const samples = new Float32Array(pcm.length >> 1);
      for (let i = 0; i < samples.length; i++) samples[i] = pcm.readInt16LE(i * 2) / 32768;
      return { rate, samples };
    }
    at += 8 + size + (size % 2);
  }
  throw new Error('No audio in the WAV file');
}

export function writeWav(clips, rate) {
  const buf = Buffer.alloc(HEADER + 2 * clips.reduce((n, c) => n + c.length, 0));
  buf.write('RIFF', 0); buf.writeUInt32LE(buf.length - 8, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(buf.length - HEADER, 40);
  let at = HEADER;
  for (const clip of clips) for (const s of clip) at = buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), at);
  return buf;
}

export const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

function pitchOf(frame, rate) {
  const min = Math.floor(rate / 400), max = Math.floor(rate / 75), n = frame.length - max;
  const scores = [];
  for (let lag = min; lag <= max; lag++) {
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < n; i++) { ab += frame[i] * frame[i + lag]; aa += frame[i] ** 2; bb += frame[i + lag] ** 2; }
    scores.push(ab / (Math.sqrt(aa * bb) || 1));
  }
  const best = Math.max(...scores);
  if (best < 0.6) return null; // not a voiced sound
  let i = scores.findIndex((s) => s >= best * 0.9); // the first strong match, or the pitch comes out an octave low
  while (scores[i + 1] > scores[i]) i++;
  return rate / (min + i);
}

export function measure({ rate, samples }, text) {
  const spoken = text.replace(/<[^>]*>|\[[A-Z]+\]/g, '').trim(); // tags are not read aloud
  const size = Math.round(rate * 0.04);
  const frames = [];
  for (let at = 0; at + size <= samples.length; at += size) {
    const frame = samples.subarray(at, at + size);
    frames.push({ frame, power: frame.reduce((sum, s) => sum + s * s, 0) / size });
  }
  const peak = frames.reduce((m, f) => Math.max(m, f.power), 0);
  const speech = frames.filter((f) => f.power > peak / 1000); // within 30 dB of the loudest frame
  if (!speech.length) throw new Error('The clip is silent');
  const pitches = speech.map((f) => pitchOf(f.frame, rate)).filter(Boolean);
  return {
    loudness: 10 * Math.log10(speech.reduce((sum, f) => sum + f.power, 0) / speech.length), // dB
    pitch: pitches.length ? 12 * Math.log2(median(pitches) / 100) : null, // semitones above 100 Hz
    pace: spoken.length / (speech.length * 0.04), // characters per second of speech
  };
}

// shortcut: floors and the 3.5 cut-off are untested guesses, set them from blind listening results.
const FLOOR = { loudness: 0.5, pitch: 0.3, pace: 0.5 };

export function findOddClips(clips) {
  return clips.map((clip) => Object.keys(FLOOR).filter((key) => {
    const all = clips.map((c) => c[key]).filter((v) => v !== null);
    if (clip[key] === null || all.length < 5) return false;
    const mid = median(all);
    const spread = Math.max(1.4826 * median(all.map((v) => Math.abs(v - mid))), FLOOR[key]);
    return Math.abs(clip[key] - mid) / spread > 3.5;
  }));
}

export function retryDelay(header, attempt) {
  const seconds = Number(header ?? NaN); // Retry-After is a number of seconds or a date
  const ms = Number.isNaN(seconds) ? Date.parse(header) - Date.now() : seconds * 1000;
  return ms >= 0 ? ms : 2000 * 2 ** attempt;
}

// Not the helper in talk.js: that one hides the status and Retry-After, which a retry needs.
async function requestSpeech(settings, onRequest) {
  for (let attempt = 0; ; attempt++) {
    await onRequest?.(); // every attempt counts, retries too
    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
      signal: AbortSignal.timeout(90_000),
    });
    if (res.ok) return res.json();
    const error = new Error(`Text to speech returned ${res.status}: ${await res.text()}`);
    if (attempt === 4 || (res.status !== 429 && res.status < 500)) throw error; // 402 means out of credits
    await new Promise((done) => setTimeout(done, retryDelay(res.headers.get('retry-after'), attempt)));
  }
}

export async function speak(text, { model, speaker, language, pace, pitch, take = 1, dir = 'out', onRequest }) {
  const settings = { model, text, language_code: language, speaker, output_audio_codec: 'wav', pace, pitch }; // unset ones vanish from the JSON, so old clips are still found
  // Take 1 keeps the name used before takes existed, so clips already paid for are found.
  const named = take > 1 ? { ...settings, take } : settings;
  const file = `${createHash('sha256').update(JSON.stringify(named)).digest('hex').slice(0, 16)}.wav`;
  const path = join(dir, file), notes = `${path}.json`;
  const ifThere = (error) => { if (error.code !== 'ENOENT') throw error; };
  const saved = await readFile(path).catch(ifThere);
  if (saved) return { ...JSON.parse(await readFile(notes, 'utf8').catch(ifThere) ?? '{}'), wav: saved, file };

  const started = new Date().toISOString();
  const { audios, warnings = [], request_id } = await requestSpeech(settings, onRequest);
  const wav = Buffer.from(audios[0], 'base64');
  readWav(wav); // never keep a broken clip
  await writeFile(notes, JSON.stringify({ started, warnings, request_id }));
  await writeFile(`${path}.part`, wav);
  await rename(`${path}.part`, path); // paid clips are kept, so a run that stops can carry on
  return { started, warnings, request_id, wav, file };
}

export async function readPieces(path) {
  const text = await readFile(path, 'utf8');
  const pieces = path.endsWith('.json') ? JSON.parse(text) : splitScript(text);
  if (!Array.isArray(pieces) || !pieces.length || pieces.some((p) => typeof p !== 'string' || !p.trim() || p.length > LIMIT)) {
    throw new Error(`${path} must hold text, or a JSON array of strings of 1 to ${LIMIT} characters`);
  }
  return pieces;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, speaker, language = 'en-IN'] = process.argv.slice(2);
  const { SARVAM_API_KEY: key, TTS_MODEL: model } = process.env;
  if (!file || !speaker || !key || !model) {
    console.error('Usage: npm run longread -- <script.txt or pieces.json> <speaker> [language]   (needs SARVAM_API_KEY and TTS_MODEL in .env)');
    process.exit(1);
  }
  await mkdir('out', { recursive: true });
  const parts = await readPieces(file);
  const audio = [], clips = [];
  for (const [i, text] of parts.entries()) {
    const { wav, file } = await speak(text, { model, speaker, language });
    const clip = readWav(wav);
    audio.push(clip);
    clips.push({ text, file, ...measure(clip, text) });
    console.log(`${i + 1}/${parts.length}`);
  }
  findOddClips(clips).forEach((odd, i) => { clips[i].odd = odd; });
  await writeFile('out/full.wav', writeWav(audio.map((a) => a.samples), audio[0].rate));
  await writeFile('out/report.json', JSON.stringify({ speaker, language, clips }, null, 2));
  console.table(clips.map(({ text, file, ...rest }) => ({ ...rest, odd: rest.odd.join(', ') })));
  console.log('Saved out/full.wav and out/report.json');
}
