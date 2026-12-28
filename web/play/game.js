// The game's decisions, with no page or sound in them.
import { change } from '../rules.js';

export const NAME = 'Bulbul Says';
export const LANGS = { 'en-IN': 'English', 'hi-IN': 'हिन्दी' };

function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// All the lines of one language in random order: half as the voice is, half repaired.
export function deal(rounds, lang, random = Math.random) {
  const lines = shuffle(rounds.filter(round => round.lang === lang), random);
  const versions = shuffle(lines.map((_, i) => (i % 2 ? 'repaired' : 'broken')), random);
  return lines.map((round, i) => ({ round, version: versions[i], answer: null, replays: 0 }));
}

const plain = text => text.trim().replace(/[०-९]/g, digit => '०१२३४५६७८९'.indexOf(digit)); // Hindi keyboards type these

// What the player typed: { value } or { error }. No error may hint at the answer.
export function readNumber(typed) {
  const text = plain(typed).replace(/^₹\s*/, '');
  if (!text) return { error: 'Type a number, or choose “Not sure”.' };
  if (/^[\d,.]+\s*(-|–|to|से)\s*[\d,.]+$/i.test(text)) return { error: 'Pick one number: what you would really do.' };
  if (/^-/.test(text)) return { error: 'It can’t be less than zero.' };
  const lakh = text.match(/^([\d.]+)\s*(?:lakhs?|lacs?|लाख)$/i);
  if (lakh) return readNumber(String(Math.round(lakh[1] * 100000)));
  // 250000, 250,000 and 2,50,000 are all fine.
  if (!/^(\d+|\d{1,3}(,\d{3})+|\d{1,2}(,\d{2})*,\d{3})(\.\d{1,2})?$/.test(text)) return { error: 'Just one number, in digits please.' };
  const value = Number(text.replaceAll(',', ''));
  return value > 9999999 ? { error: 'That is a very big number. Seven digits at most.' } : { value };
}

// half: 'am', 'pm', 'unsaid' or undefined. The value is minutes after midnight, or null when the player can't tell which half.
export function readClock(typed, half) {
  if (half === 'unsaid') return { value: null };
  const text = plain(typed);
  if (!text) return { error: 'Type a time, or choose “Not sure”.' };
  const [, h, m = '0'] = text.match(/^(\d{1,2})(?:\s*[:. ]\s*(\d{2}))?$/) ?? text.match(/^(\d{1,2})(\d{2})$/) ?? [];
  const hour = Number(h), minute = Number(m);
  if (!h || hour > 23 || minute > 59) return { error: 'That isn’t a time on the clock. Type hours and minutes.' };
  if (hour > 12 || hour === 0) return { value: hour * 60 + minute };
  if (!half) return { error: 'Morning or evening?' };
  return { value: (hour % 12 + (half === 'pm' ? 12 : 0)) * 60 + minute };
}

export const fooled = ({ round, answer }) => answer === null || answer < round.low || answer > round.high;

const clock = minutes => `${Math.floor(minutes / 60) % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${minutes < 720 ? 'AM' : 'PM'}`;
export function amount(unit, value) {
  if (value === null) return 'Not sure';
  if (unit === 'clock') return clock(value);
  const number = value.toLocaleString('en-IN');
  if (unit === 'rupees') return `₹${number}`;
  return `${number} ${value === 1 ? unit.replace(/s$/, '') : unit}`;
}
export function meant({ unit, low, high }) {
  if (low === high) return amount(unit, low);
  return unit === 'rupees' ? `${amount(unit, low)} to ${amount(unit, high)}` : `${low} to ${amount(unit, high)}`;
}
// Long rupee amounts are easy to mistype by a zero.
export const inLakh = value => (value >= 100000 ? `${value / 100000} lakh` : '');

// The part the two versions write differently, as this version writes it.
export function tricky({ broken, repaired }, version) {
  const { from, to } = change(broken.text, repaired.text);
  return (version === 'broken' ? from : to).replace(/( पर|[.।])$/, '');
}

// The words on the reveal. A repaired clip was read well, so there the voice lost nothing.
export function verdict({ round, version, answer }) {
  const right = !fooled({ round, answer }), broken = version === 'broken', aim = `It meant ${meant(round)}.`;
  if (right) return { look: 'good', words: broken ? 'You still got it. Well done!' : 'You got it right.', more: broken ? 'The voice slipped, and you worked it out anyway.' : 'The voice was clear this time.' };
  return { look: 'bad', words: answer === null ? 'The voice left you guessing.' : 'The voice fooled you.', more: `${aim} ${broken ? 'The voice lost that, not you.' : 'Even the repaired clip didn’t get that across.'}` };
}

export const buildVote = (id, lang, played) => ({
  id, lang, rounds: played.map(({ round, version, answer, replays }) => ({ line: round.id, version, answer, replays })),
});

export function tally(played) {
  const count = version => {
    const some = played.filter(turn => !version || turn.version === version);
    return { n: some.length, fooled: some.filter(fooled).length };
  };
  return { all: count(), broken: count('broken'), repaired: count('repaired') };
}

// How others did on the same clip, or null when too few have played it to say.
export function others(stats, { round, version }) {
  const { n, fooled: count } = stats?.lines?.[round.id]?.[version] ?? {};
  return Number.isInteger(n) && Number.isInteger(count) && n >= 5 && count >= 0 && count <= n ? { n, fooled: count } : null;
}

const times = n => `${n} ${n === 1 ? 'time' : 'times'}`;
export const summary = ({ fooled: count, n }) => (count ? `The voice fooled you ${times(count)} out of ${n}.` : `The voice didn’t fool you in ${n} tries.`);
export const shareText = ({ fooled: count, n }) => `${count ? `An AI voice fooled me ${times(count)} out of ${n}.` : `An AI voice tried to fool me ${n} times and couldn’t.`} Can you do exactly what it says?`;
