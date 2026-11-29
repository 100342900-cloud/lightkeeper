import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createDailyPost, createWorkshopPost } from '../core/post';

export const menu = new Hono();

menu.post('/post-daily', async (c) => {
  try {
    const { id } = await createDailyPost(undefined, true);
    return c.json<UiResponse>({ navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${id}` });
  } catch (e) {
    console.error(e);
    return c.json<UiResponse>({ showToast: 'Failed to create the daily post' }, 400);
  }
});

menu.post('/post-workshop', async (c) => {
  try {
    const post = await createWorkshopPost();
    return c.json<UiResponse>({ navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}` });
  } catch (e) {
    console.error(e);
    return c.json<UiResponse>({ showToast: 'Failed to create the workshop post' }, 400);
  }
});
