import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { redis } from '@devvit/web/server';
import { createDailyPost, createWorkshopPost } from '../core/post';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    // upgrades re-fire onAppInstall: never duplicate the Workshop post
    if (!(await redis.get('workshop-url'))) await createWorkshopPost();
    const { id } = await createDailyPost();
    return c.json<TriggerResponse>({ status: 'success', message: `daily post ${id}` });
  } catch (e) {
    console.error(e);
    return c.json<TriggerResponse>({ status: 'error', message: 'Failed to create post' }, 400);
  }
});
