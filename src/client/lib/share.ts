import type {
  Community,
  DayResult,
  InitResponse,
  PlayerStats,
} from '../../shared/api';
import { fmtTime, starStr } from './format';

export function shareLine(
  data: InitResponse,
  r: DayResult,
  stats: PlayerStats,
  community?: Community
) {
  const head =
    data.dayNumber > 0
      ? `Lightkeeper №${data.dayNumber}${data.date ? ' (replay)' : ''}`
      : `Keeper's Challenge "${data.puzzle.title ?? ''}"`;
  // spoiler-free distribution so the thread becomes a live "how many mirrors did you need" board
  const keys = community
    ? Object.keys(community.histogram)
        .map(Number)
        .sort((x, y) => x - y)
        .slice(0, 4)
    : [];
  const dist = keys.length
    ? `\n${keys.map((k) => `${k}🪞 ${'▓'.repeat(Math.max(1, Math.round(((community!.histogram[String(k)] ?? 0) / Math.max(1, community!.keepers)) * 10)))} ${community!.histogram[String(k)]}`).join('  ')}`
    : '';
  return `${head} ${starStr(r.stars)}\n🪞 ${r.mirrors} mirrors (par ${data.puzzle.par}) · ⏱ ${fmtTime(r.ms)}${stats.streak > 1 ? ` · 🔥 ${stats.streak}-day streak` : ''}${dist}\nKeeper №${r.rank} to light this harbor.`;
}
