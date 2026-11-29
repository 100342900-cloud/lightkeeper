import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, solve, isSolved, trace, validateCustom, lanternCount, type Puzzle } from '../src/shared/puzzle.ts';

const days = (n: number) => Array.from({ length: n }, (_, k) => new Date(Date.UTC(2026, 11, 1) + k * 864e5).toISOString().slice(0, 10));

test('daily puzzles are deterministic, solvable and par is exact', () => {
  for (const d of days(60)) {
    const a = generate(d);
    const b = generate(d);
    assert.deepEqual(a, b, `deterministic ${d}`);
    const sol = solve(a, a.par);
    assert.ok(sol, `solvable ${d}`);
    assert.equal(Object.keys(sol!).length, a.par);
    assert.ok(isSolved(a, sol!));
    assert.equal(solve(a, a.par - 1), null, `par minimal ${d}`);
    assert.ok(lanternCount(a) >= 3);
  }
});

test('unlit without mirrors', () => {
  const p = generate('2026-12-07');
  assert.notEqual(trace(p, {}).litLanterns.size, lanternCount(p));
});

test('custom validation', () => {
  const p: Puzzle = { id: 'x', w: 4, h: 4, cells: Array.from({ length: 16 }, () => ({ t: 'empty' as const })), sources: [{ x: 0, y: 0, dir: 1 }], budget: 2, par: 0 };
  p.cells[3 + 4 * 3] = { t: 'lantern' };
  const v = validateCustom(p);
  assert.equal(v.ok, true);
  if (v.ok) assert.equal(v.par, 1);
});
