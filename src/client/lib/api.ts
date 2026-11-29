import type { InitResponse, PublishRequest, PublishResponse, ShareResponse, SolveResponse, ValidateResponse } from '../../shared/api';
import type { Placement, Puzzle } from '../../shared/puzzle';

const post = async <T,>(path: string, body: unknown): Promise<T> => {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
};

export const api = {
  init: async (): Promise<InitResponse> => {
    const r = await fetch('/api/init');
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as InitResponse;
  },
  solve: (placement: Placement, ms: number) => post<SolveResponse>('/api/solve', { placement, ms }),
  share: (text: string) => post<ShareResponse>('/api/share', { text }),
  validate: (puzzle: Puzzle) => post<ValidateResponse>('/api/validate', { puzzle }),
  publish: (req: PublishRequest) => post<PublishResponse>('/api/publish', req),
};
