import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createPreviewPost } from '../core/post';
import { EPOCH } from '../core/game';

export const forms = new Hono();

/** Mod-only: create a post for any day (past or future) so moderators can preview a day, e.g. a prism Thursday. */
forms.post('/preview-day', async (c) => {
  const { date } = await c.req.json<{ date?: string }>();
  const d = String(date ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < EPOCH || Number.isNaN(Date.parse(`${d}T00:00:00Z`)))
    return c.json<UiResponse>({ showToast: `Use a date like 2026-12-03 (on or after ${EPOCH})` });
  try {
    const { id } = await createPreviewPost(d);
    return c.json<UiResponse>({ navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${id}` });
  } catch (e) {
    console.error(e);
    return c.json<UiResponse>({ showToast: 'Could not create the preview post' });
  }
});
