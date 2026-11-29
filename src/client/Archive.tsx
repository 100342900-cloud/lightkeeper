import { useEffect, useState } from 'react';
import { BackIcon, Star } from './components/Icons';
import type { ArchiveEntry } from '../shared/api';
import { api } from './lib/api';

const pretty = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

export function Archive({ onPick, onBack }: { onPick: (date: string) => void; onBack: () => void }) {
  const [entries, setEntries] = useState<ArchiveEntry[] | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    api
      .archive()
      .then((r) => setEntries(r.entries))
      .catch(() => setErr(true));
  }, []);

  return (
    <div className="archive">
      <header className="hud">
        <button className="iconBtn" onClick={onBack} aria-label="Back">
          <BackIcon />
        </button>
        <div className="hudTitle">
          <div className="eyebrow">Logbook</div>
          <div className="hudLabel">Past harbors</div>
        </div>
        <span />
      </header>
      <p className="tip">Replay any earlier harbor. Replays never touch your streak.</p>
      {err && <p className="tip">The fog is too thick. Try again in a moment.</p>}
      {entries && entries.length === 0 && <p className="tip">The first harbor is still lit. Come back tomorrow.</p>}
      <ul className="logbook">
        {entries?.map((e) => (
          <li key={e.date}>
            <button onClick={() => onPick(e.date)}>
              <span className="num">№{e.dayNumber}</span>
              <span className="what">
                <b>{e.label}</b>
                <small>
                  {pretty(e.date)}
                  {e.author ? ` · by u/${e.author}` : ''} · {e.keepers} {e.keepers === 1 ? 'keeper' : 'keepers'}
                </small>
              </span>
              <span className={`mini ${e.stars ? 'done' : ''}`} aria-label={e.stars ? `${e.stars} stars` : 'not played'}>
                {e.stars ? [0, 1, 2].map((k) => <Star key={k} on={k < e.stars!} size={14} />) : <em>play</em>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
