import type { Plugin } from 'vite';
import { boardKey, getArchive, getCommunity, getResult, getStats, liveStreak, loadPuzzle, publishCustom, setClock, submitSolve, todayKey, validDay } from '../src/server/core/game';
import { makeStore } from './memstore';
import { validateCustom, solve, type Puzzle } from '../src/shared/puzzle';
import type { PostKind } from '../src/shared/api';

const store = makeStore();
if (process.env.LK_TODAY) setClock(() => new Date(`${process.env.LK_TODAY}T12:00:00Z`));

// Synthetic community so the result screen looks alive in the preview (fictional usernames).
const FAKE = ['tidepool_tess', 'mossy_anchor', 'quietgull', 'brine_and_bread', 'lamp_oil_larry', 'nightferry', 'kelp_cartographer', 'saltwind', 'harbor_owl', 'driftwood_dee', 'pier_nine', 'fogbell'];
const seeded = new Set<string>();
async function seed(post: PostKind, n: number) {
  const sk = JSON.stringify(post);
  if (seeded.has(sk)) return;
  seeded.add(sk);
  const { puzzle } = await loadPuzzle(store, post);
  const best = solve(puzzle, puzzle.par)!;
  for (let k = 0; k < n; k++) {
    const name = k < FAKE.length ? FAKE[k]! : `keeper_${k}`;
    // most use par, some use one extra mirror (still a valid lit harbor)
    // ~30% of the synthetic crowd needs one extra mirror: add a harmless mirror on an unlit empty cell
    const extra = k % 3 === 1 ? puzzle.cells.findIndex((c, i) => c.t === 'empty' && best[i] === undefined && i > puzzle.cells.length - puzzle.w) : -1;
    const place = extra >= 0 ? { ...best, [extra]: '/' as const } : best;
    const r = await submitSolve(store, post, name, place, 21000 + k * 3700 + ((k * 7919) % 30000));
    if (!r.ok) await submitSolve(store, post, name, best, 30000 + k * 4100);
  }
  void puzzle;
}

export function mockApi(): Plugin {
  return {
    name: 'lightkeeper-mock-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();
        const url = new URL(req.url, 'http://x');
        const ref = new URL(req.headers.referer ?? 'http://x/');
        const mode = ref.searchParams.get('mode') ?? 'daily';
        const date = url.searchParams.get('date') && validDay(url.searchParams.get('date')!) ? url.searchParams.get('date')! : (ref.searchParams.get('date') ?? todayKey());
        const user = ref.searchParams.get('user') ?? 'you_the_keeper';
        const post: PostKind = mode === 'workshop' ? { kind: 'workshop' } : { kind: 'daily', date };
        const body = await new Promise<string>((r) => {
          let s = '';
          req.on('data', (c) => (s += c));
          req.on('end', () => r(s));
        });
        const json = (o: unknown) => {
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(o));
        };
        const bodyDate = body ? (JSON.parse(body) as { date?: string }).date : undefined;
        const key = boardKey(bodyDate && validDay(bodyDate) ? { kind: 'daily', date: bodyDate } : post);
        await seed({ kind: 'daily', date: bodyDate && validDay(bodyDate) ? bodyDate : date }, Number(ref.searchParams.get('crowd') ?? 37));
        if (url.pathname === '/api/init') {
          const { puzzle, label, dayNumber, author } = await loadPuzzle(store, post.kind === 'workshop' ? { kind: 'daily', date } : post);
          const stats = await getStats(store, user);
          return json({ type: 'init', post, dayNumber, label, author, date: url.searchParams.get('date') ?? undefined, puzzle, username: user, stats: liveStreak(stats, todayKey()), today: await getResult(store, key, user), community: await getCommunity(store, key), workshopUrl: 'https://www.reddit.com/r/lightkeeper/' });
        }
        if (url.pathname === '/api/solve') {
          const b = JSON.parse(body);
          const sp: PostKind = b.date && validDay(b.date) ? { kind: 'daily', date: b.date } : post;
          const r = await submitSolve(store, sp, user, b.placement, b.ms);
          if (!r.ok) return json({ type: 'rejected', reason: r.reason });
          return json({ type: 'solved', result: r.result, stats: r.stats, community: await getCommunity(store, key), improved: r.improved });
        }
        if (url.pathname === '/api/archive') return json({ type: 'archive', entries: await getArchive(store, user) });
        if (url.pathname === '/api/share') return json({ type: 'shared' });
        if (url.pathname === '/api/validate') return json(validateCustom(JSON.parse(body).puzzle as Puzzle));
        if (url.pathname === '/api/publish') {
          const b = JSON.parse(body);
          const r = await publishCustom(store, { ...b.puzzle, title: b.title }, user);
          return json(r.ok ? { type: 'published', url: 'https://www.reddit.com/r/lightkeeper/', par: r.par } : { type: 'error', reason: r.reason });
        }
        res.statusCode = 404;
        res.end();
      });
    },
  };
}
