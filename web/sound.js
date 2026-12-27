// All sound: recorded clips, and effects made from noise and strings.
let ctx, out, bus, voice, meter, shape;
let smooth = 0, playing;

function setup() {
  if (ctx) return;
  ctx = new AudioContext();
  out = ctx.createDynamicsCompressor();
  out.connect(ctx.destination);
  meter = ctx.createAnalyser();
  meter.fftSize = 1024;
  shape = new Float32Array(meter.fftSize);
  newBus();
}

// Everything in a scene goes through one bus, so skip can silence all of it together.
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

// Recordings end in up to half a second of nothing, and the string should snap right after the last word.
export function lastSound(data, rate, from, to) {
  let i = Math.min(data.length, Math.round(to * rate));
  while (i > from * rate && Math.abs(data[i - 1]) < 0.012) i--;
  return Math.min(to, data.length / rate, i / rate + 0.06);
}

export function play(buffer, from, to) {
  const length = Math.max(0.05, lastSound(buffer.getChannelData(0), buffer.sampleRate, from, to) - from);
  const source = ctx.createBufferSource(), edge = ctx.createGain(), now = ctx.currentTime;
  source.buffer = buffer;
  edge.gain.setValueAtTime(0, now);
  edge.gain.linearRampToValueAtTime(1, now + 0.005);
  edge.gain.setValueAtTime(1, now + Math.max(0.005, length - 0.015));
  edge.gain.linearRampToValueAtTime(0, now + length);
  source.connect(edge).connect(voice);
  edge.connect(bus);
  source.start(now, from, length);
  playing = source;
  return new Promise(done => { source.onended = done; });
}

export function stop() {
  if (!ctx) return;
  const old = bus;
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

// A string breaking: a crack, then the loose end.
export function snap() {
  hit(noise(0.07, t => (1 - t) ** 5), { type: 'highpass', from: 2600, volume: 1.6 });
  tone('triangle', 420, 70, 0.3, 0.5);
  twang(0.5, 0.05);
}
