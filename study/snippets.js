import { randomBytes, randomInt } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readWav, writeWav } from '../lib/longread.js';

const SECONDS = 12;

export const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

// Needs clips[].file in the report: the WAV's name, in the same folder as report.json.
export async function makeSnippets(reportPath, count = 20) {
  const { clips } = JSON.parse(await readFile(reportPath, 'utf8'));
  if (clips.some((c) => !c.file)) throw new Error('Every clip in the report needs a "file" field');
  const folder = dirname(reportPath);
  const audio = await Promise.all(clips.map(async (c) => readWav(await readFile(join(folder, basename(c.file))))));
  const rate = audio[0].rate;
  if (audio.some((a) => a.rate !== rate)) throw new Error('The clips have different sample rates');

  const joins = clips.slice(1).map((clip, i) => ({ left: i, right: i + 1, odd: [...new Set([...clips[i].odd, ...clip.odd])] }))
    .filter(({ left, right }) => Math.min(audio[left].samples.length, audio[right].samples.length) >= 8 * rate);
  const flagged = shuffle(joins.filter((j) => j.odd.length)), normal = shuffle(joins.filter((j) => !j.odd.length));
  const each = Math.min(Math.floor(count / 2), flagged.length, normal.length);
  if (!each) throw new Error(`Cannot balance: ${flagged.length} flagged joins, ${normal.length} normal joins`);

  const out = join(folder, 'snippets');
  await mkdir(out); // stops if it exists, so two runs never mix
  const key = [];
  for (const { left, right, odd } of shuffle([...flagged.slice(0, each), ...normal.slice(0, each)])) {
    const file = `${randomBytes(4).toString('hex')}.wav`;
    const before = randomInt(4 * rate, 8 * rate); // moves the join, so listeners cannot learn where it is
    const cut = [audio[left].samples.subarray(-before), audio[right].samples.subarray(0, SECONDS * rate - before)];
    await writeFile(join(out, file), writeWav(cut, rate));
    key.push({ file, pieces: [left + 1, right + 1], joinAt: before / rate, flagged: odd.length > 0, odd });
  }
  await writeFile(join(out, 'snippets.json'), JSON.stringify(key.map((k) => k.file)));
  await copyFile(fileURLToPath(new URL('listen.html', import.meta.url)), join(out, 'listen.html'));
  await writeFile(join(folder, 'answer-key.json'), JSON.stringify(key, null, 2)); // outside snippets/, never share it
  return key;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const key = await makeSnippets(process.argv[2] ?? 'out/report.json');
  console.log(`Saved ${key.length} snippets, half flagged. Open snippets/listen.html next to the report.`);
  if (key.length < 20) console.log('Fewer than 20: there were not enough flagged or normal joins to balance.');
}
