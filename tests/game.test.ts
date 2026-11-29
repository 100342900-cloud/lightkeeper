import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayPuzzle, previewSolve, getArchive, getStats, pickCommunityHarbor, publishCustom, setClock, submitSolve, validDay, loadPuzzle } from '../src/server/core/game.ts';
import { makeStore } from '../preview/memstore.ts';
import { solve, type Puzzle, type Cell } from '../src/shared/puzzle.ts';

const at = (d: string) => setClock(() => new Date(`${d}T09:00:00Z`));
// 2026-12-06 is a Sunday
const solveDay = async (store: ReturnType<typeof makeStore>, date: string, user: string) => {
  const { puzzle } = await dayPuzzle(store, date);
  const sol = solve(puzzle, puzzle.par)!;
  return submitSolve(store, { kind: 'daily', date }, user, sol, 15000);
};

test('day puzzles are cached and deterministic; Sunday falls back to the generator', async () => {
  const s = makeStore();
  const a = await dayPuzzle(s, '2026-12-06');
  const b = await dayPuzzle(s, '2026-12-06');
  assert.deepEqual(a, b);
  assert.equal(a.meta.label, 'Community Sunday');
  assert.equal(a.meta.author, undefined);
});

test('Sunday features the most-played community harbor, once', async () => {
  const s = makeStore();
  const mk = (): Puzzle => {
    const cells: Cell[] = Array.from({ length: 16 }, () => ({ t: 'empty' }));
    cells[13] = { t: 'lantern' }; // (1,3)
    cells[5] = { t: 'rock' }; // (1,1) blocks the straight drop, so par is 2
    return { id: 'x', w: 4, h: 4, cells, sources: [{ x: 0, y: 0, dir: 1 }], budget: 2, par: 0 };
  };
  const p1 = await publishCustom(s, mk(), 'harbor_hana');
  const p2 = await publishCustom(s, mk(), 'cove_cal');
  assert.ok(p1.ok && p2.ok);
  if (!p1.ok || !p2.ok) return;
  // cove_cal's harbor is played twice, hana's once
  at('2026-12-02');
  const sol = solve(p2.puzzle, 2)!;
  await submitSolve(s, { kind: 'ugc', key: p2.key }, 'u1', sol, 9000);
  await submitSolve(s, { kind: 'ugc', key: p2.key }, 'u2', sol, 9000);
  await submitSolve(s, { kind: 'ugc', key: p1.key }, 'u1', solve(p1.puzzle, 2)!, 9000);
  const sunday = await dayPuzzle(s, '2026-12-06');
  assert.equal(sunday.meta.author, 'cove_cal');
  assert.equal(sunday.puzzle.id, '2026-12-06');
  // next Sunday: the other harbor, then the generator
  assert.equal((await dayPuzzle(s, '2026-12-13')).meta.author, 'harbor_hana');
  assert.equal(await pickCommunityHarbor(s), null);
  assert.equal((await dayPuzzle(s, '2026-12-20')).meta.author, undefined);
  const loaded = await loadPuzzle(s, { kind: 'daily', date: '2026-12-06' });
  assert.equal(loaded.author, 'cove_cal');
});

test('streaks count consecutive live days; replays never touch the streak', async () => {
  const s = makeStore();
  at('2026-12-01');
  const r1 = await solveDay(s, '2026-12-01', 'ann');
  assert.ok(r1.ok && r1.stats.streak === 1);
  at('2026-12-02');
  const r2 = await solveDay(s, '2026-12-02', 'ann');
  assert.ok(r2.ok && r2.stats.streak === 2);
  // replay of an unplayed past day counts as played but not streak
  at('2026-12-02');
  await solveDay(s, '2026-12-01', 'bob'); // bob never played day 1 live
  const bob = await getStats(s, 'bob');
  assert.equal(bob.played, 1);
  assert.equal(bob.streak, 0);
  // gap resets
  at('2026-12-05');
  const r5 = await solveDay(s, '2026-12-05', 'ann');
  assert.ok(r5.ok && r5.stats.streak === 1 && r5.stats.bestStreak === 2);
});

test('wrong placements are rejected; better replays improve rank data only', async () => {
  const s = makeStore();
  at('2026-12-03');
  const { puzzle } = await dayPuzzle(s, '2026-12-03');
  const bad = await submitSolve(s, { kind: 'daily', date: '2026-12-03' }, 'cat', {}, 5000);
  assert.equal(bad.ok, false);
  const over = await submitSolve(s, { kind: 'daily', date: '2026-12-03' }, 'cat', { 0: '/', 1: '/', 2: '/', 3: '/', 4: '/' }, 5000);
  assert.equal(over.ok, false);
  const good = await solveDay(s, '2026-12-03', 'cat');
  assert.ok(good.ok && good.result.stars === 3 && good.result.mirrors === puzzle.par);
  assert.ok(good.ok && good.firstToday);
  const again = await solveDay(s, '2026-12-03', 'cat');
  assert.ok(again.ok && !again.improved && !again.firstToday);
  assert.equal((await getStats(s, 'cat')).played, 1);
});

test('archive lists finished days newest first with the player result; dates are validated', async () => {
  const s = makeStore();
  at('2026-12-04');
  await solveDay(s, '2026-12-02', 'dan');
  const arch = await getArchive(s, 'dan', '2026-12-04');
  assert.deepEqual(arch.map((e) => e.date), ['2026-12-03', '2026-12-02', '2026-12-01']);
  assert.equal(arch[1]!.stars, 3);
  assert.equal(arch[0]!.stars, null);
  assert.equal(arch[1]!.keepers, 1);
  assert.equal(validDay('2026-12-04', '2026-12-04'), true);
  assert.equal(validDay('2026-12-05', '2026-12-04'), false); // the future
  assert.equal(validDay('2026-11-01', '2026-12-04'), false); // before launch
  assert.equal(validDay('x', '2026-12-04'), false);
  assert.equal(validDay('2026-12-04; drop', '2026-12-04'), false);
});

test('guest preview verifies but saves nothing; all three star tiers are reachable on dailies', async () => {
  const s = makeStore();
  at('2026-12-03');
  const { puzzle } = await dayPuzzle(s, '2026-12-03');
  assert.equal(puzzle.budget, puzzle.par + 2);
  const sol = solve(puzzle, puzzle.par)!;
  const g = await previewSolve(s, { kind: 'daily', date: '2026-12-03' }, sol, 8000);
  assert.ok(g.ok && g.result.stars === 3 && g.result.rank === 0);
  assert.equal((await getArchive(s, null, '2026-12-04')).find((e) => e.date === '2026-12-03')?.keepers, 0);
  assert.equal((await getStats(s, null)).played, 0);
  const bad = await previewSolve(s, { kind: 'daily', date: '2026-12-03' }, {}, 8000);
  assert.equal(bad.ok, false);
});

test('preview plays never touch stats, streak, or the real day board', async () => {
  const s = makeStore();
  at('2026-12-01');
  await solveDay(s, '2026-12-01', 'ann');
  const before = await getStats(s, 'ann');
  assert.equal(before.played, 1);
  const { puzzle } = await dayPuzzle(s, '2026-12-03');
  const sol = solve(puzzle, puzzle.par)!;
  // future-dated (no preview flag) — still isolated
  const r1 = await submitSolve(s, { kind: 'daily', date: '2026-12-03' }, 'ann', sol, 9000);
  assert.ok(r1.ok && r1.firstToday === false);
  assert.equal((await getStats(s, 'ann')).played, 1);
  assert.equal(await s.zCard('day:2026-12-03:board'), 0);
  // explicit preview flag on a past date — use that day's own solution
  const { puzzle: p1 } = await dayPuzzle(s, '2026-12-01');
  const r2 = await submitSolve(s, { kind: 'daily', date: '2026-12-01', preview: true }, 'ann', solve(p1, p1.par)!, 9000);
  assert.ok(r2.ok);
  assert.equal((await getStats(s, 'ann')).played, 1);
  assert.equal(await s.zCard('demo:2026-12-01:board'), 0);
});
