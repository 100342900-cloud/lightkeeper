import './index.css';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/familjen-grotesk';

import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type {
  Community,
  DayResult,
  InitResponse,
  PlayerStats,
} from '../shared/api';
import type { Placement } from '../shared/puzzle';
import { api } from './lib/api';
import { Archive } from './Archive';
import { Play } from './Play';
import { Result } from './Result';
import { Workshop } from './Workshop';

type Done = {
  result: DayResult;
  stats: PlayerStats;
  community: Community;
  placement: Placement;
  guest?: boolean;
};
type View = 'play' | 'result' | 'archive';

export const App = () => {
  const [data, setData] = useState<InitResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [view, setView] = useState<View>('play');
  const [round, setRound] = useState(0);

  const load = useCallback((date?: string) => {
    api
      .init(date)
      .then((d) => {
        setErr(null);
        setData(d);
        setRound((r) => r + 1);
        if (d.today) {
          setDone({
            result: d.today,
            stats: d.stats,
            community: d.community,
            placement: d.today.placement,
          });
          setView('result');
        } else {
          setDone(null);
          setView('play');
        }
      })
      .catch(() => setErr('The fog is too thick. Could not load the harbor.'));
  }, []);

  useEffect(() => load(), [load]);

  if (err)
    return (
      <div className="center fog">
        <div>
          <p>{err}</p>
          <button className="primary" onClick={() => load()}>
            Try again
          </button>
        </div>
      </div>
    );
  if (!data)
    return (
      <div className="center">
        <div className="boot">
          <div className="loader" aria-label="Loading" />
          <span>Lighting the lamp…</span>
        </div>
      </div>
    );
  if (data.post.kind === 'workshop')
    return <Workshop username={data.username} />;

  const canArchive = data.post.kind !== 'ugc';
  if (view === 'archive')
    return (
      <Archive
        onBack={() => setView(done ? 'result' : 'play')}
        onPick={(d) => load(d)}
      />
    );
  if (view === 'result' && done)
    return (
      <Result
        data={data}
        result={done.result}
        stats={done.stats}
        community={done.community}
        placement={done.placement}
        workshopUrl={data.workshopUrl}
        guest={done.guest}
        onReplay={() => setView('play')}
        onArchive={canArchive ? () => setView('archive') : undefined}
      />
    );
  return (
    <Play
      key={round + (view === 'play' && done ? 'r' : '')}
      data={data}
      onSolved={(r, p) => {
        setDone({
          result: r.result,
          stats: r.stats,
          community: r.community,
          placement: p,
          guest: !!r.guest,
        });
        setView('result');
      }}
      onBack={
        done
          ? () => setView('result')
          : canArchive
            ? () => setView('archive')
            : undefined
      }
    />
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
