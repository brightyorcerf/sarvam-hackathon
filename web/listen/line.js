// One finished test is one line of text. The page, the server and votes.js all read and write it here.
// CUT1 <random id> <set> <pair>:<clip on the first button><clip picked> ... five times. Clips are 1 or 2 as listed in pairs.json, 0 is "no real difference".
export const writeVote = ({ id, set, answers }) => `CUT1 ${id} ${set} ${answers.map((a) => `${a.pair}:${a.first}${a.pick}`).join(' ')}`;

// Finds every line in any text, so a pasted chat works. A saved vote has its time in front.
export function readVotes(text) {
  return [...text.matchAll(/(?:(\d{4}-\d\d-\d\dT[\d:.]+Z) )?(CUT1 ([a-f0-9]{32}) (\d{1,3})((?: [a-z0-9]{8}:[12][012]){5}))(?![\w:])/g)].map(([, time, line, id, set, answers]) => ({
    time, line, id, set: Number(set),
    answers: answers.trim().split(' ').map((a) => ({ pair: a.slice(0, 8), first: Number(a[9]), pick: Number(a[10]) })),
  }));
}
