// Sarvam says od-IN for Odia. Browsers and screen readers know it as "or".
export const langOf = (code) => (code.startsWith('od') ? 'or' : code.slice(0, 2));

// Splits a line into [before, the part that differs from the other line, after]. Full stops, commas and joiners don't count.
export function split(text, other) {
  const words = text.split(' '), others = other.split(' '), key = (w) => w?.replace(/[.,।?!\u200c\u200d]/g, '').toLowerCase();
  let from = 0, to = 0;
  while (from < words.length && key(words[from]) === key(others[from])) from++;
  while (to < words.length - from && to < others.length - from && key(words.at(-1 - to)) === key(others.at(-1 - to))) to++;
  return [words.slice(0, from), words.slice(from, words.length - to), words.slice(words.length - to)].map((w) => w.join(' '));
}

// The part of a bug that broke, as [what the app sends, what the voice says].
const PAIRS = { tablet: ['tab.', 'tab'], rupee: ['रु.', 'रु'], hiss: ['Yes.', 'Yessssssss'], silence: ['नहीं।', 'नहीं …'] }; // where comparing words doesn't find it
export function broke({ id, request, heard }) {
  if (PAIRS[id]) return PAIRS[id];
  const [, sent, after] = split(request.text, heard);
  return [after ? sent : sent.replace(/[.।]$/, ''), split(heard, request.text)[1].replace(/[.,।]+$/, '') || 'nothing at all'];
}
