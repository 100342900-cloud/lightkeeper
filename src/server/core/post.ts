import { reddit, context, redis } from '@devvit/web/server';
import { dayNumber, dayPuzzle, todayKey, type Store } from './game';

const prettyDate = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Creates today's daily post once per subreddit (idempotent across cron + install + menu). */
export const createDailyPost = async (date = todayKey(), force = false) => {
  const lockKey = `daily-post:${date}`;
  const existing = await redis.get(lockKey);
  if (existing && !force) return { id: existing, created: false };
  const { meta } = await dayPuzzle(redis as unknown as Store, date);
  const post = await reddit.submitCustomPost({
    title: `Lightkeeper #${dayNumber(date)} · ${meta.label}${meta.author ? ` (harbor by u/${meta.author})` : ''} · ${prettyDate(date)}`,
    entry: 'default',
    postData: { kind: 'daily', date },
    textFallback: { text: `Today's Lightkeeper puzzle: bend the lighthouse beam with mirrors to light every lantern. Open this post on new Reddit or the app to play.` },
  });
  await redis.set(lockKey, post.id);
  try {
    if (context.subredditName) {
      // keep only the newest daily post stickied, so the sub front page always shows today's puzzle
      await post.sticky(1);
    }
  } catch (e) {
    console.warn('sticky failed (needs mod permission)', e);
  }
  return { id: post.id, created: true };
};

export const createWorkshopPost = async () => {
  const post = await reddit.submitCustomPost({
    title: '🛠️ Lightkeeper Workshop — build a harbor for other keepers',
    entry: 'default',
    postData: { kind: 'workshop' },
    textFallback: { text: 'The Lightkeeper Workshop: design your own lighthouse puzzle and publish it for the community.' },
  });
  await redis.set('workshop-url', `https://www.reddit.com${post.permalink}`);
  return post;
};

/** Moderator preview of any day's harbor. Does not take the daily lock, so the real post on that day is still created. */
export const createPreviewPost = async (date: string) => {
  const { meta } = await dayPuzzle(redis as unknown as Store, date);
  const post = await reddit.submitCustomPost({
    title: `Lightkeeper №${dayNumber(date)} · ${meta.label}${meta.author ? ` (harbor by u/${meta.author})` : ''} · preview of ${prettyDate(date)}`,
    entry: 'default',
    postData: { kind: 'daily', date, preview: true },
    textFallback: { text: `Preview of the Lightkeeper harbor for ${prettyDate(date)}. Open this post on new Reddit or the app to play.` },
  });
  await redis.set(`preview-post:${post.id}`, date);
  return { id: post.id };
};
