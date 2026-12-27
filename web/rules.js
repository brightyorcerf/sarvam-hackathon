// The show's decisions, with no page or sound in them.
export const NAMES = { mummy: 'Mummy', papa: 'Papa', dadi: 'Dadi' };

// An act needs both recordings and at least one lost fact of its own. Without a real failure no string may snap.
export function playable(show) {
  return (show.acts ?? []).filter(act => NAMES[act.who] && act.typed && act.mended && act.facts?.length
    && act.wrong?.file && act.wrong.heard && act.right?.file && act.right.heard
    && act.wrong.lost?.length && act.wrong.lost.every(key => act.facts.some(fact => fact.key === key)));
}

// The words that differ between two lines, without the words they share at both ends.
export function change(before, after) {
  const a = before.split(' '), b = after.split(' ');
  let start = 0, end = 0;
  while (start < Math.min(a.length, b.length) && a[start] === b[start]) start++;
  while (end < Math.min(a.length, b.length) - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return { from: a.slice(start, a.length - end).join(' '), to: b.slice(start, b.length - end).join(' ') };
}

// The words of `after` that replaced this label, or '' if the two lines differ anywhere else as well.
export function swapped(label, before, after) {
  const { from, to } = change(before, after);
  return from && label.includes(from) ? to : '';
}

// What the string says after the mend: "5-10 ml" becomes "5 to 10 ml".
export function newLabel(label, typed, mended) {
  const to = swapped(label, typed, mended);
  return to ? label.replace(change(typed, mended).from, () => to) : label;
}

// Cuts a line into plain and marked parts. marks: [{ label, look }]
export function parts(text, marks) {
  const spots = [];
  for (const { label, look } of marks) {
    let at = label ? text.indexOf(label) : -1;
    while (at >= 0 && spots.some(s => at < s.at + s.text.length && s.at < at + label.length)) at = text.indexOf(label, at + 1);
    if (at >= 0) spots.push({ at, text: label, look });
  }
  spots.sort((a, b) => a.at - b.at);
  const out = [];
  let from = 0;
  for (const { at, text: marked, look } of spots) {
    if (at > from) out.push({ text: text.slice(from, at) });
    out.push({ text: marked, look });
    from = at + marked.length;
  }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out;
}

// From the whole line to the smallest piece that still failed. null if nothing smaller failed.
export function shrinking(act) {
  const failed = (act.steps ?? []).filter(step => step.fails && step.text !== act.typed);
  if (!failed.length) return null;
  return { texts: [act.typed, ...failed.map(step => step.text)], file: failed.at(-1).file };
}

// The score card, or null unless every number was really counted.
export function scoreCard(score) {
  const { lines, wrong, spelled, mended, broken } = score ?? {};
  if (![lines, wrong, spelled, mended, broken].every(n => Number.isInteger(n) && n >= 0) || !lines) return null;
  return [[`${wrong} of ${lines}`, 'test lines changed meaning'], [`${spelled} of ${wrong}`, 'right when spelled out'], [`${mended} of ${wrong}`, `right after our simple rewrite, ${broken || 'none'} made worse`]];
}
