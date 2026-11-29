import { generate, isSolved, starsFor, WEEK, weekdayOf, validateCustom, type Puzzle, type Placement } from '../../shared/puzzle';
import type { Community, DayResult, PlayerStats, PostKind } from '../../shared/api';

/** Minimal subset of the Devvit Redis client, so the same logic runs in tests / local preview. */
export type Store = {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<unknown>;
  incrBy(key: string, value: number): Promise<number>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hSet(key: string, values: Record<string, string>): Promise<number>;
  hIncrBy(key: string, field: string, value: number): Promise<number>;
  zAdd(key: string, ...members: { member: string; score: number }[]): Promise<number>;
  zRange(key: string, start: number, stop: number, options?: { by: 'rank' | 'score' | 'lex' }): Promise<{ member: string; score: number }[]>;
  zRank(key: string, member: string): Promise<number | undefined>;
  zScore(key: string, member: string): Promise<number | undefined>;
  zCard(key: string): Promise<number>;
  zIncrBy(key: string, member: string, value: number): Promise<number>;
};

export const EPOCH = '2026-12-01'; // Lightkeeper #1
let clock: () => Date = () => new Date();
/** Test/preview hook: pin "now" so day-dependent logic can be exercised. Never called in production. */
export const setClock = (fn: () => Date) => {
  clock = fn;
};
export const todayKey = (now = clock()) => now.toISOString().slice(0, 10);
export const dayNumber = (dateKey: string) =>
  Math.max(1, Math.round((Date.parse(`${dateKey}T00:00:00Z`) - Date.parse(`${EPOCH}T00:00:00Z`)) / 864e5) + 1);
export const prevDay = (dateKey: string) => new Date(Date.parse(`${dateKey}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);
export const HARBOR_GOAL = 100;

const scoreOf = (mirrors: number, ms: number) => mirrors * 1e9 + Math.min(ms, 999_999_999);

export function isPreview(post: PostKind): boolean {
  // Moderator preview posts (and any future-dated daily) must never touch stats / streak / flair / boards.
  if (post.kind !== 'daily') return false;
  if (post.preview) return true;
  return post.date > todayKey();
}

export function boardKey(post: PostKind): string {
  if (post.kind === 'daily') return isPreview(post) ? `demo:${post.date}` : `day:${post.date}`;
  return post.kind === 'ugc' ? `ugc:${post.key}` : 'workshop';
}

type DayMeta = { label: string; author?: string; ugcKey?: string };

/**
 * Picks the community harbor for a Sunday: the most-played keeper-made harbor that has not been
 * featured yet. Returns null when the Workshop has nothing worthy (falls back to the generator).
 */
export async function pickCommunityHarbor(store: Store): Promise<{ key: string; puzzle: Puzzle } | null> {
  const all = await store.zRange('ugc:index', 0, -1, { by: 'rank' });
  const featured = await store.hGetAll('ugc:featured');
  const ranked = all.filter((m) => !featured[m.member]).sort((a, b) => b.score - a.score || a.member.localeCompare(b.member));
  for (const m of ranked) {
    const raw = await store.get(`ugc:${m.member}:puzzle`);
    if (!raw) continue;
    const puzzle = JSON.parse(raw) as Puzzle;
    if (puzzle.par >= 2) return { key: m.member, puzzle };
  }
  return null;
}

export function validDay(date: string, today = todayKey()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= EPOCH && date <= today && !Number.isNaN(Date.parse(`${date}T00:00:00Z`));
}

export async function dayPuzzle(store: Store, date: string): Promise<{ puzzle: Puzzle; meta: DayMeta }> {
  const cached = await store.get(`day:${date}:puzzle`);
  const cachedMeta = await store.get(`day:${date}:meta`);
  if (cached && cachedMeta) return { puzzle: JSON.parse(cached) as Puzzle, meta: JSON.parse(cachedMeta) as DayMeta };
  const recipe = WEEK[weekdayOf(date)]!;
  let puzzle: Puzzle = generate(date);
  let meta: DayMeta = { label: recipe.label };
  if (weekdayOf(date) === 0) {
    const pick = await pickCommunityHarbor(store);
    if (pick) {
      puzzle = { ...pick.puzzle, id: date };
      meta = { label: 'Community Sunday', ...(pick.puzzle.author ? { author: pick.puzzle.author } : {}), ugcKey: pick.key };
      await store.hSet('ugc:featured', { [pick.key]: date });
    }
  }
  await store.set(`day:${date}:puzzle`, JSON.stringify(puzzle));
  await store.set(`day:${date}:meta`, JSON.stringify(meta));
  return { puzzle, meta };
}

export async function loadPuzzle(store: Store, post: PostKind): Promise<{ puzzle: Puzzle; label: string; dayNumber: number; author?: string }> {
  if (post.kind === 'ugc') {
    const raw = await store.get(`ugc:${post.key}:puzzle`);
    if (!raw) throw new Error('Community puzzle not found');
    const puzzle = JSON.parse(raw) as Puzzle;
    return { puzzle, label: "Keeper's Challenge", dayNumber: 0, ...(puzzle.author ? { author: puzzle.author } : {}) };
  }
  const date = post.kind === 'daily' ? post.date : todayKey(); // preview posts also carry a date
  const { puzzle, meta } = await dayPuzzle(store, date);
  return { puzzle, label: meta.label, dayNumber: dayNumber(date), ...(meta.author ? { author: meta.author } : {}) };
}

export type ArchiveEntry = { date: string; dayNumber: number; label: string; author?: string; stars: number | null; mirrors: number | null; keepers: number };

/** The last `n` finished harbors (never today's), newest first, with the player's own result. */
export async function getArchive(store: Store, user: string | null, today = todayKey(), n = 10): Promise<ArchiveEntry[]> {
  const out: ArchiveEntry[] = [];
  let d = prevDay(today);
  while (out.length < n && d >= EPOCH) {
    const { meta } = await dayPuzzle(store, d);
    const res = user ? await store.get(`day:${d}:res:${user}`) : undefined;
    const r = res ? (JSON.parse(res) as DayResult) : null;
    out.push({ date: d, dayNumber: dayNumber(d), label: meta.label, ...(meta.author ? { author: meta.author } : {}), stars: r?.stars ?? null, mirrors: r?.mirrors ?? null, keepers: await store.zCard(`day:${d}:board`) });
    d = prevDay(d);
  }
  return out;
}

export async function getStats(store: Store, user: string | null): Promise<PlayerStats> {
  const empty: PlayerStats = { streak: 0, bestStreak: 0, played: 0, perfect: 0, lastDate: null };
  if (!user) return empty;
  const h = await store.hGetAll(`user:${user}`);
  return {
    streak: Number(h.streak ?? 0),
    bestStreak: Number(h.bestStreak ?? 0),
    played: Number(h.played ?? 0),
    perfect: Number(h.perfect ?? 0),
    lastDate: h.lastDate ?? null,
  };
}

/** A streak only counts if yesterday (or today) was solved; otherwise display 0. */
export function liveStreak(s: PlayerStats, today: string): PlayerStats {
  if (!s.lastDate || (s.lastDate !== today && s.lastDate !== prevDay(today))) return { ...s, streak: 0 };
  return s;
}

export async function getCommunity(store: Store, key: string, avatars?: (u: string) => Promise<string | undefined>): Promise<Community> {
  const [keepers, hist, topRaw] = await Promise.all([
    store.zCard(`${key}:board`),
    store.hGetAll(`${key}:hist`),
    store.zRange(`${key}:board`, 0, 4, { by: 'rank' }),
  ]);
  const top = await Promise.all(
    topRaw.map(async (t) => ({
      name: t.member,
      mirrors: Math.floor(t.score / 1e9),
      ms: t.score % 1e9,
      avatar: avatars ? await avatars(t.member).catch(() => undefined) : undefined,
    }))
  );
  const histogram: Record<string, number> = {};
  for (const [k, v] of Object.entries(hist)) if (Number(v) > 0) histogram[k] = Number(v);
  return { keepers, goal: Math.max(HARBOR_GOAL, Math.ceil((keepers + 1) / 100) * 100), histogram, top };
}

export async function getResult(store: Store, key: string, user: string | null): Promise<DayResult | null> {
  if (!user) return null;
  const raw = await store.get(`${key}:res:${user}`);
  if (!raw) return null;
  const r = JSON.parse(raw) as DayResult;
  const rank = await store.zRank(`${key}:board`, user);
  return { ...r, rank: (rank ?? 0) + 1 };
}

/** Logged-out players still get a verified result card (stars, community histogram); nothing is saved. */
export async function previewSolve(store: Store, post: PostKind, placement: Placement, ms: number): Promise<{ ok: false; reason: string } | { ok: true; result: DayResult }> {
  const { puzzle } = await loadPuzzle(store, post);
  if (!isSolved(puzzle, placement)) return { ok: false, reason: 'Some lanterns are still dark.' };
  const mirrors = Object.keys(placement).length;
  return { ok: true, result: { mirrors, ms: Math.max(1000, Math.min(Math.round(ms), 24 * 3600 * 1000)), stars: starsFor(puzzle.par, mirrors), rank: 0, placement } };
}

export async function submitSolve(
  store: Store,
  post: PostKind,
  user: string,
  placement: Placement,
  ms: number
): Promise<{ ok: false; reason: string } | { ok: true; result: DayResult; stats: PlayerStats; improved: boolean; firstToday: boolean }> {
  const { puzzle } = await loadPuzzle(store, post);
  if (!isSolved(puzzle, placement)) return { ok: false, reason: 'Some lanterns are still dark.' };
  // Preview / future-dated posts: verify the solve for the UI, but write nothing.
  if (isPreview(post)) {
    const mirrors = Object.keys(placement).length;
    const safeMs = Math.max(1000, Math.min(Math.round(ms), 24 * 3600 * 1000));
    const result: DayResult = { mirrors, ms: safeMs, stars: starsFor(puzzle.par, mirrors), rank: 0, placement };
    return { ok: true, result, stats: await getStats(store, user), improved: false, firstToday: false };
  }
  const key = boardKey(post);
  const mirrors = Object.keys(placement).length;
  const safeMs = Math.max(1000, Math.min(Math.round(ms), 24 * 3600 * 1000));
  const stars = starsFor(puzzle.par, mirrors);
  const prev = await getResult(store, key, user);
  const score = scoreOf(mirrors, safeMs);
  let improved = false;
  if (!prev) {
    if (post.kind === 'ugc') await store.zIncrBy('ugc:index', post.key, 1);
    await store.zAdd(`${key}:board`, { member: user, score });
    await store.hIncrBy(`${key}:hist`, String(mirrors), 1);
    await store.set(`${key}:res:${user}`, JSON.stringify({ mirrors, ms: safeMs, stars, rank: 0, placement }));
  } else if (mirrors < prev.mirrors) {
    // replays can improve the mirror count (time of the better run counts) — keeps "go for par" fun
    improved = true;
    await store.zAdd(`${key}:board`, { member: user, score });
    await store.hIncrBy(`${key}:hist`, String(prev.mirrors), -1);
    await store.hIncrBy(`${key}:hist`, String(mirrors), 1);
    await store.set(`${key}:res:${user}`, JSON.stringify({ mirrors, ms: safeMs, stars, rank: 0, placement }));
  }
  // streaks only for daily posts of *today* (playing an old day still counts as played, not streak)
  let stats = await getStats(store, user);
  const firstToday = !prev;
  if (!prev) {
    const upd: Record<string, string> = { played: String(stats.played + 1) };
    if (stars === 3) upd.perfect = String(stats.perfect + 1);
    if (post.kind === 'daily' && post.date === todayKey()) {
      const streak = stats.lastDate === prevDay(post.date) ? stats.streak + 1 : stats.lastDate === post.date ? stats.streak : 1;
      upd.streak = String(streak);
      upd.bestStreak = String(Math.max(streak, stats.bestStreak));
      upd.lastDate = post.date;
    }
    await store.hSet(`user:${user}`, upd);
    stats = await getStats(store, user);
  } else if (improved && stars === 3 && prev.stars !== 3) {
    await store.hIncrBy(`user:${user}`, 'perfect', 1);
    stats = await getStats(store, user);
  }
  const result = (await getResult(store, key, user))!;
  return { ok: true, result, stats, improved, firstToday };
}

export async function publishCustom(store: Store, puzzle: Puzzle, author: string) {
  const v = validateCustom(puzzle);
  if (!v.ok) return v;
  const id = (await store.incrBy('ugc:seq', 1)).toString(36);
  const clean: Puzzle = { ...puzzle, id: `ugc:${id}`, par: v.par, author, title: (puzzle.title ?? '').slice(0, 60) };
  await store.set(`ugc:${id}:puzzle`, JSON.stringify(clean));
  await store.zAdd('ugc:index', { member: id, score: 0 });
  return { ok: true as const, key: id, par: v.par, puzzle: clean };
}

export function flairText(stats: PlayerStats): string {
  if (stats.streak >= 2) return `🔦 Keeper · ${stats.streak}-day streak`;
  return `🔦 Keeper · ${stats.played} lit`;
}

/** Spoiler-free share text, Wordle-style. Omit keeper line when rank is unset (preview / guest). */
export function shareText(dayNo: number, label: string, r: DayResult, par: number, streak: number, opts?: { preview?: boolean }): string {
  const stars = '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars);
  const t = `${Math.floor(r.ms / 60000)}:${String(Math.floor((r.ms % 60000) / 1000)).padStart(2, '0')}`;
  const head = dayNo > 0 ? `Lightkeeper #${dayNo}` : label;
  const body = `${head} ${stars}\n🪞 ${r.mirrors} mirrors (par ${par}) · ⏱ ${t}${streak > 1 ? ` · 🔥 ${streak}` : ''}`;
  if (r.rank > 0) return `${body}\nI was keeper #${r.rank} to light the harbor tonight.`;
  if (opts?.preview) return `${body}\nPreview · spoiler-free result.`;
  return body;
}
