export const fmtTime = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
export const untilNext = (now = Date.now()) => {
  const d = new Date(now);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 1);
  const s = Math.max(0, Math.floor((next - now) / 1000));
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;
};
export const starStr = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

import type { Puzzle } from '../../shared/puzzle';
/** One-line "today's twist" so each day's new mechanic is named, not discovered by accident. */
export const twist = (p: Puzzle): string => {
  const bits: string[] = [];
  if (p.cells.some((c) => c.t === 'prism')) bits.push('Prisms split the beam in two');
  if (p.cells.some((c) => c.t === 'mirror')) bits.push('Grey mirrors are fixed in place');
  if (p.sources.length > 1) bits.push('Two lighthouses');
  if (!bits.length) bits.push('Rocks block the beam');
  return bits.join(' · ');
};
