import type { DayResult, InitResponse, PlayerStats } from '../../shared/api';
import { fmtTime, starStr } from './format';

export function shareLine(data: InitResponse, r: DayResult, stats: PlayerStats) {
  const head = data.dayNumber > 0 ? `Lightkeeper №${data.dayNumber}${data.date ? ' (replay)' : ''}` : `Keeper's Challenge "${data.puzzle.title ?? ''}"`;
  return `${head} ${starStr(r.stars)}\n🪞 ${r.mirrors} mirrors (par ${data.puzzle.par}) · ⏱ ${fmtTime(r.ms)}${stats.streak > 1 ? ` · 🔥 ${stats.streak}-day streak` : ''}\nKeeper №${r.rank} to light this harbor.`;
}
