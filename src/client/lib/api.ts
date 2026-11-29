import type { ArchiveResponse, InitResponse, PublishRequest, PublishResponse, ShareResponse, SolveResponse, ValidateResponse } from '../../shared/api';
import type { Placement, Puzzle } from '../../shared/puzzle';

const post = async <T,>(path: string, body: unknown): Promise<T> => {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
};

export const api = {
  // The first call into a cold app can be slow: time out and retry instead of hanging on a spinner.
  init: async (date?: string): Promise<InitResponse> => {
    const url = date ? `/api/init?date=${encodeURIComponent(date)}` : '/api/init';
    let last: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 8000);
      try {
        const r = await fetch(url, { signal: ctl.signal });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return (await r.json()) as InitResponse;
      } catch (e) {
        last = e;
      } finally {
        clearTimeout(t);
      }
    }
    throw last;
  },
  solve: (placement: Placement, ms: number, date?: string) => post<SolveResponse>('/api/solve', { placement, ms, ...(date ? { date } : {}) }),
  archive: async (): Promise<ArchiveResponse> => {
    const r = await fetch('/api/archive');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as ArchiveResponse;
  },
  share: (text: string) => post<ShareResponse>('/api/share', { text }),
  validate: (puzzle: Puzzle) => post<ValidateResponse>('/api/validate', { puzzle }),
  publish: (req: PublishRequest) => post<PublishResponse>('/api/publish', req),
};
