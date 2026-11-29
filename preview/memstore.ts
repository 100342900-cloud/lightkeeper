import type { Store } from '../src/server/core/game';

/** In-memory stand-in for the Devvit Redis subset the game uses (tests + local preview only). */
export const makeStore = (): Store => {
  const kv = new Map<string, string>();
  const hashes = new Map<string, Map<string, string>>();
  const zsets = new Map<string, Map<string, number>>();
  const H = (k: string) => hashes.get(k) ?? (hashes.set(k, new Map()), hashes.get(k)!);
  const Z = (k: string) => zsets.get(k) ?? (zsets.set(k, new Map()), zsets.get(k)!);
  const sorted = (k: string) => [...Z(k).entries()].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
  return {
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
    zRange: async (k, a, b) => {
      const arr = sorted(k);
      const end = b < 0 ? arr.length + b : b;
      return arr.slice(a, end + 1).map(([member, score]) => ({ member, score }));
    },
    zRank: async (k, m) => {
      const i = sorted(k).findIndex(([x]) => x === m);
      return i < 0 ? undefined : i;
    },
    zScore: async (k, m) => Z(k).get(m),
    zCard: async (k) => Z(k).size,
    zIncrBy: async (k, m, v) => {
      const n = (Z(k).get(m) ?? 0) + v;
      Z(k).set(m, n);
      return n;
    },
  };
};
