import rounds from '../web/play/rounds.json' with { type: 'json' };

// The free store allows 2,000 saves and lists a month, and locks us out for 30 days after that.
const PER_VISITOR = 30, MOST = 700; // saves. Friends on one wifi, or one phone company, can share an address
const FRESH = 5 * 60, DAY = 86_400; // seconds. Counts are read from the store this often at most, and once a day when voting is over
const FOLDER = 'play/';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const CLOSES = '2026-12-29T15:00:00+05:30'; // also written in web/play/RULES.md

// Small JSON only. Asking for this type also stops other websites from posting through a visitor's browser.
async function readBody(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const text = await request.text();
  if (text.length > 2000) return null;
  try { return JSON.parse(text); } catch { return null; }
}

const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const lines = new Map(rounds.map((r) => [r.id, r]));
export const isFooled = ({ line, answer }) => answer === null || answer < lines.get(line).low || answer > lines.get(line).high;

function readRound(round, lang) {
  const { line, version, answer, replays } = round ?? {};
  const about = lines.get(line);
  if (about?.lang !== lang || !['broken', 'repaired'].includes(version) || ![0, 1].includes(replays)) return null;
  if (answer !== null && !(Number.isFinite(answer) && answer >= 0 && answer <= (about.unit === 'clock' ? 1439 : 9_999_999))) return null;
  return { line, version, answer, replays };
}

// Returns only the parts we keep, or null if this is not one finished game.
export function readPlay(body) {
  const { id, lang, rounds: played } = body ?? {};
  if (typeof id !== 'string' || !UUID.test(id) || !['en-IN', 'hi-IN'].includes(lang) || !Array.isArray(played) || played.length !== 4) return null;
  const kept = played.map((r) => readRound(r, lang));
  if (kept.includes(null) || new Set(kept.map((r) => r.line)).size !== 4 || kept.filter((r) => r.version === 'broken').length !== 2) return null;
  return { id, game: { lang, rounds: kept } };
}

// A game as a file name: play/<id>/<lang>/syrup.broken.510.0/... with "x" for not sure. The comma stands for a decimal point.
export const nameOf = ({ id, game }) => FOLDER + [id, game.lang, ...game.rounds.map((r) => [r.line, r.version, r.answer === null ? 'x' : String(r.answer).replace('.', ','), r.replays].join('.'))].join('/');
function readName(pathname) {
  const [id, lang, ...rounds] = pathname.slice(FOLDER.length).split('/');
  return readPlay({ id, lang, rounds: rounds.map((text) => {
    const [line, version, answer, replays] = text.split('.');
    return { line, version, answer: answer === 'x' ? null : Number(answer?.replace(',', '.')), replays: Number(replays) };
  }) });
}
// The store's clock gives the time. The first game of an id counts. Late ones are saved but never counted.
export function sortPlays(files) {
  const kept = new Map(), left = { late: 0, again: 0 };
  for (const { pathname, uploadedAt } of files.toSorted((a, b) => Date.parse(a.uploadedAt) - Date.parse(b.uploadedAt))) {
    const play = readName(pathname);
    if (!play) continue;
    if (Date.parse(uploadedAt) > Date.parse(CLOSES)) left.late++;
    else if (kept.has(play.id)) left.again++;
    else kept.set(play.id, play.game);
  }
  return { games: [...kept.values()], ...left };
}

export function countPlays(games) {
  const counts = Object.fromEntries(rounds.map((r) => [r.id, { broken: { n: 0, fooled: 0 }, repaired: { n: 0, fooled: 0 } }]));
  for (const round of games.flatMap((g) => g.rounds)) {
    const count = counts[round.line][round.version];
    count.n++;
    if (isFooled(round)) count.fooled++;
  }
  return { people: games.length, lines: counts };
}

export function playApi({ store, ready, now = Date.now }) {
  // shortcut: these live in one server's memory, so another server starts from zero. Fine for hundreds of players, use a database for more.
  const saves = new Map();
  let all = 0, counts = null, readAt = -Infinity;
  const closes = Date.parse(CLOSES);
  return {
    async GET() {
      if (!ready()) return reply(503, { error: 'No counts here' });
      try {
        const open = now() <= closes, fresh = open ? FRESH : DAY;
        // The first read after closing is always new, so the last votes are in it.
        if (now() - readAt > fresh * 1000 || (!open && readAt <= closes)) {
          readAt = now(); // before the request, so a failing store is not asked again and again
          counts = store.list(FOLDER).then((files) => countPlays(sortPlays(files).games));
        }
        return Response.json({ ...await counts, open }, { headers: { 'Cache-Control': `public, max-age=0, s-maxage=${fresh}` } });
      } catch {
        return reply(503, { error: 'No counts right now' });
      }
    },
    async POST(request) {
      if (!ready()) return reply(503, { error: 'Votes are not being saved here' });
      if (now() > closes) return reply(410, { error: 'Voting is over' });
      try {
        const play = readPlay(await readBody(request));
        if (!play) return reply(400, { error: 'That is not a finished game' });
        const who = request.headers.get('x-real-ip') ?? 'unknown', used = saves.get(who) ?? 0;
        if (used >= PER_VISITOR || all >= MOST) return reply(429, { error: 'Too many games today' });
        saves.set(who, used + 1);
        all++;
        await store.save(nameOf(play));
        return reply(200, { saved: true });
      } catch {
        return reply(503, { error: 'The vote could not be saved' });
      }
    },
  };
}
