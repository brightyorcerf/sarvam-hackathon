// The game's decisions, with no page or sound in them.
const NAMES = { mummy: 'Mummy', papa: 'Papa', dadi: 'Dadi' };
export const SECRETS = { guilty: 'Guilty', furious: 'Furious', heartbroken: 'Heartbroken', innocent: 'Far too innocent' };

export const nameOf = line => line.name ?? NAMES[line.who];

const usable = take => Boolean(take?.file && take.secret && take.end > take.cut);

export const playable = episode => episode.lines.filter(line => usable(line.takes?.base));
export const choices = line => Object.keys(SECRETS).filter(name => usable(line.takes[name]));

// picks: { [lineId]: { name, take } }
export const takeFor = (line, picks) => picks[line.id]?.take ?? line.takes.base;

export const shouldPoint = (index, cuts) => index === 1 && cuts === 0;

// Shocked faces after a line. Only an accusation and the last word earn them: elsewhere the next line lands faster.
export function reactions(lines, index, take) {
  if (take.mood !== 'angry' && index < lines.length - 1) return [];
  return Object.keys(NAMES).filter(who => who !== lines[index].who && lines.some(line => line.who === who));
}

// The question: an actor the player left alone says a line again with a secret nobody has heard yet.
// quiz (optional, from episode.json): { line, truth, lie, question }, where truth and lie are names of takes.
export function question(lines, picks, directed, quiz, random = Math.random) {
  const askable = lines.map(line => ({ line, names: choices(line).filter(name => line.takes[name] !== takeFor(line, picks)) }))
    .filter(({ names }) => names.length > 1);
  if (!askable.length) return null;
  const left = askable.filter(({ line }) => !directed.has(line.who)), untouched = askable.filter(({ line }) => !picks[line.id]);
  const pool = [left, untouched, askable].find(list => list.length);
  const planned = pool.find(({ line, names }) => line.id === quiz?.line && names.includes(quiz.truth) && names.includes(quiz.lie));
  const { line, names } = planned ?? pool[Math.floor(random() * pool.length)];
  const first = Math.floor(random() * names.length), second = (first + 1 + Math.floor(random() * (names.length - 1))) % names.length;
  const [truth, lie] = planned ? [quiz.truth, quiz.lie] : [names[first], names[second]];
  const answer = random() < 0.5 ? 0 : 1;
  const options = [line.takes[lie].secret, line.takes[lie].secret];
  options[answer] = line.takes[truth].secret;
  return { line, take: line.takes[truth], options, answer, text: (planned && quiz.question) ?? `What is ${nameOf(line)} thinking now?` };
}

// hook: the episode's own opening question, such as "Who ate the cake?"
export function shareText(lines, picks, hook = '') {
  const pick = lines.findLast(line => picks[line.id]);
  const mine = pick && SECRETS[picks[pick.id].name];
  return `${hook} ${mine ? `In my version, ${nameOf(pick)} is ${mine.toLowerCase()}. Now you direct.` : 'Everyone in this family is lying. You direct.'}`.trim();
}
