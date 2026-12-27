// All sound: parts of recorded files, an echo for secrets, and effects made from noise and strings.
let ctx, out, bus, voice, meter, room, shape;
let smooth = 0, playing;

function setup() {
  if (ctx) return;
  ctx = new AudioContext();
  out = ctx.createDynamicsCompressor();
  out.connect(ctx.destination);
  meter = ctx.createAnalyser();
  meter.fftSize = 1024;
  shape = new Float32Array(meter.fftSize);
  room = echo();
  newBus();
}

// Everything in a scene goes through one bus, so CUT! can silence all of it together.
function newBus() {
  bus = ctx.createGain();
  bus.connect(out);
  voice = ctx.createGain();
  voice.connect(meter);
}

function noise(seconds, curve) {
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * curve(i / data.length);
  return buffer;
}

function echo() {
  const input = ctx.createGain(), delay = ctx.createDelay(1), back = ctx.createGain();
  const soft = ctx.createBiquadFilter(), hall = ctx.createConvolver(), wet = ctx.createGain();
  delay.delayTime.value = 0.21;
  back.gain.value = 0.36;
  soft.type = 'lowpass';
  soft.frequency.value = 2400;
  hall.buffer = noise(1.1, t => (1 - t) ** 3);
  wet.gain.value = 0.5;
  input.connect(delay).connect(soft).connect(back).connect(delay);
  soft.connect(wet);
  input.connect(hall).connect(wet);
  return { input, wet };
}

// Call from a tap. iPhones also need the "playback" type, or the silent switch mutes the page.
export const on = () => ctx?.state === 'running';
export async function unlock() {
  setup();
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  const blip = ctx.createBufferSource();
  blip.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
  blip.connect(ctx.destination);
  blip.start();
  // A blocked browser never answers, so stop waiting and say so.
  await Promise.race([ctx.resume(), new Promise(done => setTimeout(done, 3000))]);
  if (!on()) throw new Error('Sound is blocked');
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => ctx && (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}));
  // A phone call can leave the sound paused, and only a tap may restart it.
  document.addEventListener('pointerdown', () => ctx && ctx.state !== 'running' && ctx.resume().catch(() => {}));
}

const loaded = new Map();
export function load(url) {
  if (!loaded.has(url)) {
    const job = fetch(url).then(reply => {
      if (!reply.ok) throw new Error(`${url}: ${reply.status}`);
      return reply.arrayBuffer();
    }).then(decode);
    job.catch(() => loaded.delete(url));
    loaded.set(url, job);
  }
  return loaded.get(url);
}
export function decode(bytes) {
  setup();
  return ctx.decodeAudioData(bytes);
}

// Recordings end in up to half a second of nothing, which kills the timing of a joke.
export function lastSound(data, rate, from, to) {
  let i = Math.min(data.length, Math.round(to * rate));
  while (i > from * rate && Math.abs(data[i - 1]) < 0.012) i--;
  return Math.min(to, data.length / rate, i / rate + 0.06);
}

export function play(buffer, from, to, secret = false) {
  const length = Math.max(0.05, lastSound(buffer.getChannelData(0), buffer.sampleRate, from, to) - from);
  const source = ctx.createBufferSource(), edge = ctx.createGain(), now = ctx.currentTime;
  source.buffer = buffer;
  edge.gain.setValueAtTime(0, now);
  edge.gain.linearRampToValueAtTime(1, now + 0.005);
  edge.gain.setValueAtTime(1, now + Math.max(0.005, length - 0.015));
  edge.gain.linearRampToValueAtTime(0, now + length);
  source.connect(edge).connect(voice);
  edge.connect(bus);
  if (secret) {
    edge.connect(room.input);
    room.wet.connect(bus);
  }
  source.start(now, from, length);
  playing = source;
  return new Promise(done => { source.onended = done; });
}

export function stop() {
  if (!ctx) return;
  const old = bus;
  room.wet.disconnect();
  voice.disconnect();
  playing?.stop(ctx.currentTime + 0.06);
  old.gain.setTargetAtTime(0, ctx.currentTime, 0.006);
  setTimeout(() => old.disconnect(), 60);
  newBus();
}

export function level() {
  if (!ctx) return 0;
  meter.getFloatTimeDomainData(shape);
  const loud = Math.min(1, Math.sqrt(shape.reduce((sum, v) => sum + v * v, 0) / shape.length) * 5);
  smooth += (loud - smooth) * (loud > smooth ? 0.55 : 0.25);
  return smooth;
}

function hit(buffer, { type = 'lowpass', from = 1000, to = from, volume = 1, wait = 0, rate = 1 } = {}) {
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  const now = ctx.currentTime + wait;
  source.buffer = buffer;
  source.playbackRate.value = rate;
  filter.type = type;
  filter.frequency.setValueAtTime(from, now);
  filter.frequency.exponentialRampToValueAtTime(to, now + buffer.duration);
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(bus);
  source.start(now);
}

function tone(type, pitch, end, seconds, volume, wait = 0) {
  const osc = ctx.createOscillator(), gain = ctx.createGain(), soft = ctx.createBiquadFilter();
  const now = ctx.currentTime + wait;
  osc.type = type;
  osc.frequency.setValueAtTime(pitch, now);
  osc.frequency.exponentialRampToValueAtTime(end, now + seconds);
  soft.frequency.setValueAtTime(3200, now);
  soft.frequency.exponentialRampToValueAtTime(300, now + seconds);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  osc.connect(soft).connect(gain).connect(bus);
  osc.start(now);
  osc.stop(now + seconds);
}

export function clap(wait = 0) {
  hit(noise(0.09, t => (1 - t) ** 6), { type: 'bandpass', from: 1900, volume: 2, wait });
  hit(noise(0.05, t => (1 - t) ** 3), { type: 'highpass', from: 3500, volume: 0.7, wait });
  tone('triangle', 330, 120, 0.12, 0.6, wait);
}

// Brass, strings and a drum, each hit a step higher: the "somebody is lying" chord.
export function sting(step = 0) {
  const root = 146.8 * 2 ** (step / 12);
  for (const n of [0, 3, 6, 12, 15]) {
    tone('sawtooth', root * 2 ** (n / 12), root * 2 ** ((n - 0.3) / 12), 0.95, 0.07);
    tone('sawtooth', root * 1.008 * 2 ** (n / 12), root * 2 ** (n / 12), 0.95, 0.06);
  }
  tone('sine', 120, 42, 0.6, 0.6);
  hit(noise(0.25, t => (1 - t) ** 4), { type: 'highpass', from: 5000, volume: 0.12 });
}

export function thunder() {
  hit(noise(2.6, t => (1 - t) ** 2 * (0.55 + 0.45 * Math.sin(t * 40 + Math.sin(t * 91)))), { from: 900, to: 60, volume: 1.4 });
}

// A plucked string (Karplus-Strong): a burst of noise going round a short loop until it settles.
let string;
export function twang(rate = 1, wait = 0) {
  if (!string) {
    string = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = string.getChannelData(0), loop = Math.round(ctx.sampleRate / 196);
    for (let i = 0; i < data.length; i++) {
      data[i] = i < loop ? Math.random() * 1.4 - 0.7 : (data[i - loop] + data[i - loop + 1]) * 0.497;
    }
  }
  hit(string, { from: 5000, to: 900, volume: 0.6, rate, wait });
}
