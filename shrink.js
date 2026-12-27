// Finds the smallest piece of a line that still fails. Each question costs a clip, so it halves first and never asks twice.
export async function shrink(text, fails) {
  const steps = [], known = new Map();
  const ask = async (words) => {
    const piece = words.join(' ');
    if (!known.has(piece)) {
      known.set(piece, await fails(piece));
      steps.push({ text: piece, fails: known.get(piece) });
    }
    return known.get(piece);
  };
  let words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length || !await ask(words)) return { smallest: null, steps };
  // Cut from each end only: the trigger stays one piece of the line, as it was typed.
  for (const cut of [(n) => words.slice(n), (n) => words.slice(0, words.length - n)]) {
    for (let n = words.length >> 1; n >= 1;) {
      if (n < words.length && await ask(cut(n))) { words = cut(n); n = Math.min(n, words.length >> 1); } else n >>= 1;
    }
  }
  return { smallest: words.join(' '), steps };
}
