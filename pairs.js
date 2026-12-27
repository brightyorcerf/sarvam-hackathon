// Turns the finished test clips into the blind test: web/listen/*.flac, pairs.json and key.sha256, plus the private key.
import { execFile } from 'node:child_process';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const newId = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('');

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// pairs: [{ id, question, line }]. As many sets as lines: three main pairs, one tag, one luck, never the same line twice in a set.
export function makeSets(pairs) {
  const of = (question) => pairs.filter((p) => p.question === question);
  const count = of('main').length;
  const deal = (list, times) => shuffle(Array.from({ length: Math.ceil(times / list.length) }, () => shuffle([...list])).flat().slice(0, times));
  for (let attempt = 0; attempt < 10_000; attempt++) {
    const main = deal(of('main'), 3 * count), tag = deal(of('tag'), count), luck = deal(of('luck'), count);
    const sets = Array.from({ length: count }, () => {
      const set = [];
      for (const deck of [luck, tag, main, main, main]) {
        const at = deck.findIndex((p) => !set.some((s) => s.line === p.line));
        if (at < 0) return null;
        set.push(...deck.splice(at, 1));
      }
      return shuffle(set.map((p) => p.id));
    });
    if (!sets.includes(null)) return sets;
  }
  throw new Error('The lines cannot be spread over the sets');
}

// clips: [{ line, A, B, C, B2? }] with file paths. lines: [{ id, size, fits: { english, roman } }].
export function makeTest(clips, lines, closes) {
  if (!(Date.parse(closes) > 0) || !/(Z|[+-]\d\d:\d\d)$/.test(closes)) throw new Error('The closing time needs a time zone, like 2026-12-29T14:00:00+05:30');
  if (new Set(clips.map((c) => c.line)).size !== clips.length) throw new Error('A line appears twice');
  const made = clips.flatMap((clip) => {
    const line = lines.find((l) => l.id === clip.line);
    if (!line || !['tiny', 'full'].includes(line.size) || !line.fits?.english || !line.fits.roman) throw new Error(`Line ${clip.line} needs a size and a secret`);
    for (const version of ['A', 'B', 'C']) if (!clip[version]) throw new Error(`Line ${clip.line} has no clip ${version}`);
    return [['main', 'C'], ['tag', 'A'], ...(clip.B2 ? [['luck', 'B2']] : [])].map(([question, other]) => ({
      id: newId(), question, line: line.id, size: line.size, secret: { english: line.fits.english, roman: line.fits.roman },
      clips: shuffle(['B', other]).map((version) => ({ version, from: clip[version], file: `${randomBytes(6).toString('hex')}.flac` })),
    }));
  });
  if (!made.some((p) => p.question === 'luck')) throw new Error('No line has a B2 clip for the luck check');
  const sets = makeSets(made);
  shuffle(made);
  const byId = (value) => Object.fromEntries(made.map((p) => [p.id, value(p)]));
  return {
    files: made.flatMap((p) => p.clips.map(({ from, file }) => ({ from, file }))),
    pairs: { closes, pairs: byId((p) => ({ secret: p.secret, clips: p.clips.map((c) => c.file) })), sets },
    key: { salt: randomBytes(16).toString('hex'), pairs: byId((p) => ({ question: p.question, line: p.line, size: p.size, clips: p.clips.map((c) => c.version) })) },
  };
}

export const sha256 = (data) => createHash('sha256').update(data).digest('hex');

export function isInside(folder, path) {
  const way = relative(folder, resolve(path));
  return !isAbsolute(way) && !way.startsWith('..');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [clipsFile, keyFile, closes] = process.argv.slice(2);
  const root = dirname(fileURLToPath(import.meta.url)), out = join(root, 'web/listen');
  if (!closes) {
    console.error('Usage: node pairs.js <clips.json> <key file outside the repo> <closing time, like 2026-12-29T14:00:00+05:30>   (needs ffmpeg)');
    process.exit(1);
  }
  if (isInside(root, keyFile)) throw new Error('Keep the key outside the repo until voting closes');
  const { TEST } = await import('./episode.js');
  if (!TEST) throw new Error('episode.js has no TEST lines');
  const { files, pairs, key } = makeTest(JSON.parse(await readFile(clipsFile, 'utf8')), TEST, closes);
  const keyText = JSON.stringify(key, null, 1);
  await writeFile(keyFile, keyText, { flag: 'wx' }); // an old key may already have votes, so it is never replaced
  await mkdir(out, { recursive: true });
  for (const old of await readdir(out)) if (/^[a-f0-9]{12}\.flac$/.test(old)) await rm(join(out, old));
  for (const { from, file } of files) {
    // A random bit of silence, so two copies of one clip are not the same file.
    await promisify(execFile)('ffmpeg', ['-loglevel', 'error', '-i', from, '-map_metadata', '-1', '-af', `apad=pad_dur=${(0.02 + randomInt(100) / 1000).toFixed(3)}`, '-c:a', 'flac', join(out, file)]);
  }
  await writeFile(join(out, 'pairs.json'), JSON.stringify(pairs, null, 1));
  await writeFile(join(out, 'key.sha256'), `${sha256(keyText)}\n`);
  console.log(`${Object.keys(pairs.pairs).length} pairs, ${files.length} clips, ${pairs.sets.length} sets. Keep ${resolve(keyFile)} private until ${closes}.`);
}
