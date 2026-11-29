import './index.css';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/inter';

import { StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Community, DayResult, InitResponse, PlayerStats } from '../shared/api';
import type { Placement } from '../shared/puzzle';
import { api } from './lib/api';
import { Play } from './Play';
import { Result } from './Result';
import { Workshop } from './Workshop';

type Done = { result: DayResult; stats: PlayerStats; community: Community; placement: Placement };

export const App = () => {
  const [data, setData] = useState<InitResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [replay, setReplay] = useState(0);

  useEffect(() => {
    api
      .init()
      .then((d) => {
        setData(d);
        if (d.today) setDone({ result: d.today, stats: d.stats, community: d.community, placement: d.today.placement });
      })
      .catch(() => setErr('The fog is too thick — could not load the harbor.'));
  }, []);

  const onSolved = useCallback((r: { result: DayResult; stats: PlayerStats; community: Community }, placement: Placement) => {
    setDone({ result: r.result, stats: r.stats, community: r.community, placement });
  }, []);

  if (err) return <div className="center fog">{err}</div>;
  if (!data)
    return (
      <div className="center">
        <div className="loader" aria-label="Loading" />
      </div>
    );
  if (data.post.kind === 'workshop') return <Workshop username={data.username} />;
  if (done && replay === 0)
    return (
      <Result
        data={data}
        result={done.result}
        stats={done.stats}
        community={done.community}
        placement={done.placement}
        workshopUrl={data.workshopUrl}
        onReplay={() => setReplay((r) => r + 1)}
      />
    );
  return (
    <Play
      key={replay}
      data={data}
      onSolved={(r, p) => {
        onSolved(r, p);
        setReplay(0);
      }}
      onBack={done ? () => setReplay(0) : undefined}
    />
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
