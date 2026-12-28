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
  const lakh = text.match(/^([\d.]+)\s*(?:lakhs?|lacs?|l|लाख)$/i);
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
// Rupee amounts are easy to mistype by a zero, or to give in lakh by habit, so the player sees what they typed.
export const inWords = value => `That is ${amount('rupees', value)}${value >= 100000 && value % 1000 === 0 ? `, or ${value / 100000} lakh` : ''}.`;

// The part the two versions write differently, as this version writes it.
export function tricky({ broken, repaired }, version) {
  const { from, to } = change(broken.text, repaired.text);
  return (version === 'broken' ? from : to).replace(/( पर|[.।])$/, '');
}

// The words on the reveal. A repaired clip was read well, so there the voice gets no blame.
export function verdict({ round, version, answer }) {
  const aim = `It meant ${meant(round)}.`, half = round.unit === 'clock';
  if (!fooled({ round, answer })) {
    if (version === 'repaired') return { look: 'good', words: 'You got it right.', more: 'The voice was clear this time.' };
    return { look: 'good', words: 'You got there.', more: half ? 'But the voice never said morning. You had to guess that.' : `But the voice slipped. ${aim}` };
  }
  if (version === 'repaired') return { look: 'bad', words: answer === null ? 'You weren’t sure.' : 'You missed this one.', more: `The voice was right. ${aim}` };
  if (answer === null) return { look: 'bad', words: 'The voice left you guessing.', more: `${half ? 'It never said morning or evening, so you couldn’t know.' : 'It lost the meaning, not you.'} ${aim}` };
  return { look: 'bad', words: 'The voice fooled you.', more: `${aim} The voice lost that, not you.` };
}
export function short({ version, answer, ...turn }) {
  if (!fooled({ ...turn, answer })) return 'You got it';
  return version === 'repaired' ? 'You missed it' : answer === null ? 'Left you guessing' : 'Fooled you';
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
export const summary = ({ fooled: count, n }) => (count ? `You went wrong or weren’t sure ${times(count)} out of ${n}.` : `You got all ${n} right.`);
export const shareText = ({ fooled: count, n }) => `An AI voice told me what to do. ${count ? `I went wrong or wasn’t sure ${times(count)} out of ${n}.` : `I got all ${n} right.`} What would you do?`;
