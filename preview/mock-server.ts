import type { Plugin } from 'vite';
import { boardKey, getCommunity, getResult, getStats, liveStreak, loadPuzzle, publishCustom, submitSolve, todayKey, type Store } from '../src/server/core/game';
import { validateCustom, solve, type Puzzle } from '../src/shared/puzzle';
import type { PostKind } from '../src/shared/api';

// In-memory Redis subset
const kv = new Map<string, string>();
const hashes = new Map<string, Map<string, string>>();
const zsets = new Map<string, Map<string, number>>();
const H = (k: string) => hashes.get(k) ?? (hashes.set(k, new Map()), hashes.get(k)!);
const Z = (k: string) => zsets.get(k) ?? (zsets.set(k, new Map()), zsets.get(k)!);
const sorted = (k: string) => [...Z(k).entries()].sort((a, b) => a[1] - b[1]);
export const store: Store = {
  get: async (k) => kv.get(k),
  set: async (k, v) => kv.set(k, v),
  incrBy: async (k, v) => {
    const n = Number(kv.get(k) ?? 0) + v;
    kv.set(k, String(n));
    return n;
  },
  hGetAll: async (k) => Object.fromEntries(H(k)),
  hSet: async (k, vals) => {
    for (const [f, v] of Object.entries(vals)) H(k).set(f, v);
    return Object.keys(vals).length;
  },
  hIncrBy: async (k, f, v) => {
    const n = Number(H(k).get(f) ?? 0) + v;
    H(k).set(f, String(n));
    return n;
  },
  zAdd: async (k, ...m) => {
    for (const x of m) Z(k).set(x.member, x.score);
    return m.length;
  },
  zRange: async (k, a, b) => sorted(k).slice(a, b + 1).map(([member, score]) => ({ member, score })),
  zRank: async (k, m) => {
    const i = sorted(k).findIndex(([x]) => x === m);
    return i < 0 ? undefined : i;
  },
  zScore: async (k, m) => Z(k).get(m),
  zCard: async (k) => Z(k).size,
};

// Synthetic community so the result screen looks alive in the preview (fictional usernames).
const FAKE = ['tidepool_tess', 'mossy_anchor', 'quietgull', 'brine_and_bread', 'lamp_oil_larry', 'nightferry', 'kelp_cartographer', 'saltwind', 'harbor_owl', 'driftwood_dee', 'pier_nine', 'fogbell'];
let seeded = false;
async function seed(post: PostKind, n: number) {
  if (seeded) return;
  seeded = true;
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
        const date = ref.searchParams.get('date') ?? todayKey();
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
        await seed({ kind: 'daily', date }, Number(ref.searchParams.get('crowd') ?? 37));
        const key = boardKey(post);
        if (url.pathname === '/api/init') {
          const { puzzle, label, dayNumber } = await loadPuzzle(store, post.kind === 'workshop' ? { kind: 'daily', date } : post);
          const stats = await getStats(store, user);
          return json({ type: 'init', post, dayNumber, label, puzzle, username: user, stats: liveStreak(stats, todayKey()), today: await getResult(store, key, user), community: await getCommunity(store, key), workshopUrl: 'https://www.reddit.com/r/lightkeeper/' });
        }
        if (url.pathname === '/api/solve') {
          const b = JSON.parse(body);
          const r = await submitSolve(store, post, user, b.placement, b.ms);
          if (!r.ok) return json({ type: 'rejected', reason: r.reason });
          return json({ type: 'solved', result: r.result, stats: r.stats, community: await getCommunity(store, key), improved: r.improved });
        }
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
