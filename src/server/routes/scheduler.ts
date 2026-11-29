import { Hono } from 'hono';
import type { TaskResponse } from '@devvit/web/server';
import { createDailyPost } from '../core/post';

export const scheduler = new Hono();

// Fires at 00:01 UTC: a fresh harbor for everyone, everywhere, at the same moment.
scheduler.post('/daily-post', async (c) => {
  try {
    await createDailyPost();
  } catch (e) {
    console.error('daily post failed', e);
  }
  return c.json<TaskResponse>({ status: 'ok' }, 200);
});
