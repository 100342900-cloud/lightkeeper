import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareLine } from '../src/client/lib/share.ts';
import { shareText } from '../src/server/core/game.ts';
import type { InitResponse, DayResult, PlayerStats, Community } from '../src/shared/api.ts';

const puzzle = {
  id: '2026-12-07',
  w: 5,
  h: 5,
  cells: Array.from({ length: 25 }, () => ({ t: 'empty' as const })),
  sources: [{ x: 0, y: 0, dir: 1 as const }],
  budget: 3,
  par: 2,
};

const stats: PlayerStats = { streak: 1, bestStreak: 1, played: 2, perfect: 1, lastDate: '2026-12-07' };
const community: Community = { keepers: 0, goal: 100, histogram: {}, top: [] };
const result: DayResult = { mirrors: 2, ms: 1000, stars: 3, rank: 0, placement: {} };

const baseInit = (preview: boolean): InitResponse => ({
  type: 'init',
  post: preview ? { kind: 'daily', date: '2026-12-07', preview: true } : { kind: 'daily', date: '2026-12-07' },
  dayNumber: 7,
  label: 'Calm Monday',
  puzzle,
  username: 'ann',
  stats,
  today: result,
  community,
});

test('shareLine omits Keeper №0 on preview (rank 0)', () => {
  const text = shareLine(baseInit(true), result, stats, community);
  assert.match(text, /Lightkeeper №7/);
  assert.match(text, /Preview · spoiler-free result/);
  assert.doesNotMatch(text, /Keeper №0/);
  assert.doesNotMatch(text, /Keeper №/);
});

test('shareLine includes correct keeper № on real daily', () => {
  const ranked = { ...result, rank: 4 };
  const text = shareLine(baseInit(false), ranked, stats, community);
  assert.match(text, /Keeper №4 to light this harbor/);
  assert.doesNotMatch(text, /Preview/);
});

test('shareText mirrors preview / ranked behavior', () => {
  assert.doesNotMatch(shareText(7, 'Calm Monday', result, 2, 1, { preview: true }), /keeper #0/i);
  assert.match(shareText(7, 'Calm Monday', result, 2, 1, { preview: true }), /Preview/);
  assert.match(shareText(7, 'Calm Monday', { ...result, rank: 2 }, 2, 1), /keeper #2/);
});
