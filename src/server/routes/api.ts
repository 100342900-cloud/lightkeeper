import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type { ArchiveResponse, InitResponse, PostKind, PublishRequest, PublishResponse, ShareRequest, ShareResponse, SolveRequest, SolveResponse, ValidateResponse } from '../../shared/api';
import { boardKey, flairText, getArchive, getCommunity, getResult, getStats, isPreview, liveStreak, loadPuzzle, previewSolve, publishCustom, submitSolve, todayKey, validDay, type Store } from '../core/game';
import { validateCustom, type Puzzle } from '../../shared/puzzle';

export const api = new Hono();
const store = redis as unknown as Store;

/** A past day can be replayed from any daily/workshop post; it never touches streaks. */
const withDate = (base: PostKind, date: string | undefined | null): PostKind =>
  date && base.kind !== 'ugc' && validDay(date) ? { kind: 'daily', date } : base;

const postKind = (): PostKind => {
  const d = (context.postData ?? {}) as Record<string, unknown>;
  if (d.kind === 'ugc' && typeof d.key === 'string') return { kind: 'ugc', key: d.key };
  if (d.kind === 'workshop') return { kind: 'workshop' };
  if (d.kind === 'daily' && typeof d.date === 'string') {
    const preview = d.preview === true;
    return preview ? { kind: 'daily', date: d.date, preview: true } : { kind: 'daily', date: d.date };
  }
  return { kind: 'daily', date: todayKey() };
};

const avatarCache = new Map<string, string | undefined>();
const avatar = async (u: string) => {
  if (avatarCache.has(u)) return avatarCache.get(u);
  const a = await reddit.getSnoovatarUrl(u).catch(() => undefined);
  avatarCache.set(u, a);
  return a;
};

api.get('/init', async (c) => {
  try {
    const post = withDate(postKind(), c.req.query('date'));
    const username = (await reddit.getCurrentUsername()) ?? null;
    const { puzzle, label, dayNumber, author } = await loadPuzzle(store, post.kind === 'workshop' ? { kind: 'daily', date: todayKey() } : post);
    const key = boardKey(post);
    const workshopUrl = (await redis.get('workshop-url')) ?? undefined;
    const [stats, today, community, av] = await Promise.all([
      getStats(store, username),
      getResult(store, key, username),
      getCommunity(store, key, avatar),
      username ? avatar(username) : Promise.resolve(undefined),
    ]);
    return c.json<InitResponse>({ type: 'init', post, dayNumber, label, author, date: c.req.query('date') && post.kind === 'daily' ? post.date : undefined, puzzle, username, avatar: av, stats: liveStreak(stats, todayKey()), today, community, workshopUrl });
  } catch (e) {
    console.error('init failed', e);
    return c.json({ status: 'error', message: 'Could not load the harbor' }, 500);
  }
});

api.post('/solve', async (c) => {
  const username = await reddit.getCurrentUsername();
  const body = await c.req.json<SolveRequest>();
  const post = withDate(postKind(), body.date);
  if (!username) {
    const g = await previewSolve(store, post, body.placement ?? {}, Number(body.ms) || 0);
    if (!g.ok) return c.json<SolveResponse>({ type: 'rejected', reason: g.reason });
    const community = await getCommunity(store, boardKey(post), avatar);
    return c.json<SolveResponse>({ type: 'solved', result: g.result, stats: await getStats(store, null), community, improved: false, guest: true });
  }
  const res = await submitSolve(store, post, username, body.placement ?? {}, Number(body.ms) || 0);
  if (!res.ok) return c.json<SolveResponse>({ type: 'rejected', reason: res.reason });
  if (res.firstToday && context.subredditName && !isPreview(post)) {
    // reward the habit, not the grind: flair shows the streak
    await reddit
      .setUserFlair({ subredditName: context.subredditName, username, text: flairText(res.stats), backgroundColor: '#14213d', textColor: 'light' })
      .catch((e: unknown) => console.warn('flair failed', e));
  }
  const community = await getCommunity(store, boardKey(post), avatar);
  return c.json<SolveResponse>({ type: 'solved', result: res.result, stats: res.stats, community, improved: res.improved });
});

api.get('/archive', async (c) => {
  const username = (await reddit.getCurrentUsername()) ?? null;
  return c.json<ArchiveResponse>({ type: 'archive', entries: await getArchive(store, username) });
});

api.post('/share', async (c) => {
  const { text } = await c.req.json<ShareRequest>();
  if (!context.postId) return c.json<ShareResponse>({ type: 'error', reason: 'No post' });
  try {
    const comment = await reddit.submitComment({ id: context.postId, text: String(text).slice(0, 500), runAs: 'USER' });
    console.log('share ok', context.postId, comment.id, comment.permalink);
    return c.json<ShareResponse>({ type: 'shared', commentUrl: comment.permalink });
  } catch (e) {
    console.error('share failed', e);
    return c.json<ShareResponse>({ type: 'error', reason: 'Could not post the comment' });
  }
});

api.post('/validate', async (c) => {
  const { puzzle } = await c.req.json<{ puzzle: Puzzle }>();
  return c.json<ValidateResponse>(validateCustom(puzzle));
});

api.post('/publish', async (c) => {
  const username = await reddit.getCurrentUsername();
  if (!username) return c.json<PublishResponse>({ type: 'error', reason: 'Log in to publish' });
  const { puzzle, title } = await c.req.json<PublishRequest>();
  const res = await publishCustom(store, { ...puzzle, title }, username);
  if (!res.ok) return c.json<PublishResponse>({ type: 'error', reason: res.reason });
  const safeTitle = (title || 'A new harbor').replace(/\s+/g, ' ').slice(0, 60);
  const post = await reddit.submitCustomPost({
    title: `🗼 Keeper's Challenge: ${safeTitle} (par ${res.par})`,
    entry: 'default',
    postData: { kind: 'ugc', key: res.key },
    runAs: 'USER',
    userGeneratedContent: { text: `Custom Lightkeeper puzzle "${safeTitle}" by u/${username}` },
    textFallback: { text: `Keeper's Challenge "${safeTitle}" (par ${res.par}): bend the lighthouse beam with mirrors to light every lantern. Open this post on new Reddit or the app to play.` },
  });
  return c.json<PublishResponse>({ type: 'published', url: `https://www.reddit.com${post.permalink}`, par: res.par });
});
