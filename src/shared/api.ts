import type { Puzzle, Placement, Stars } from './puzzle';

export type PostKind =
  | { kind: 'daily'; date: string; preview?: boolean }
  | { kind: 'ugc'; key: string }
  | { kind: 'workshop' };

export type PlayerStats = {
  streak: number;
  bestStreak: number;
  played: number;
  perfect: number; // 3-star days
  lastDate: string | null;
};

export type DayResult = { mirrors: number; ms: number; stars: Stars; rank: number; placement: Placement };

export type Community = {
  keepers: number; // solvers today
  goal: number; // harbor milestone
  histogram: Record<string, number>; // mirrors used -> players
  top: { name: string; mirrors: number; ms: number; avatar?: string | undefined }[];
};

export type InitResponse = {
  type: 'init';
  post: PostKind;
  dayNumber: number;
  label: string;
  author?: string | undefined;
  date?: string | undefined; // set when playing a past harbor
  puzzle: Puzzle;
  username: string | null;
  avatar?: string | undefined;
  stats: PlayerStats;
  today: DayResult | null;
  community: Community;
  workshopUrl?: string | undefined;
};

export type SolveRequest = { placement: Placement; ms: number; date?: string };
export type SolveResponse =
  | { type: 'solved'; result: DayResult; stats: PlayerStats; community: Community; improved: boolean; guest?: boolean }
  | { type: 'rejected'; reason: string };

export type ShareRequest = { text: string };
export type ShareResponse = { type: 'shared'; commentUrl?: string } | { type: 'error'; reason: string };

export type PublishRequest = { puzzle: Puzzle; title: string };
export type PublishResponse = { type: 'published'; url: string; par: number } | { type: 'error'; reason: string };

export type ValidateResponse = { ok: true; par: number } | { ok: false; reason: string };

export type ArchiveEntry = { date: string; dayNumber: number; label: string; author?: string; stars: number | null; mirrors: number | null; keepers: number };
export type ArchiveResponse = { type: 'archive'; entries: ArchiveEntry[] };
