import { useState } from 'react';
import { navigateTo, showToast } from '@devvit/web/client';
import type {
  Community,
  DayResult,
  InitResponse,
  PlayerStats,
} from '../shared/api';
import { fmtTime, untilNext } from './lib/format';
import { Board } from './components/Board';
import type { Placement } from '../shared/puzzle';
import { api } from './lib/api';
import {
  ArchiveIcon,
  FlameIcon,
  MirrorIcon,
  ShareIcon,
  Star,
} from './components/Icons';
import { shareLine } from './lib/share';

type Props = {
  data: InitResponse;
  result: DayResult;
  stats: PlayerStats;
  community: Community;
  placement: Placement;
  onReplay: () => void;
  workshopUrl?: string | undefined;
  onArchive?: (() => void) | undefined;
  guest?: boolean | undefined;
};

export function Result({
  data,
  result,
  stats,
  community,
  placement,
  onReplay,
  workshopUrl,
  onArchive,
  guest,
}: Props) {
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const hist = community.histogram;
  const keys = Object.keys(hist)
    .map(Number)
    .sort((a, b) => a - b);
  const max = Math.max(1, ...keys.map((k) => hist[String(k)] ?? 0));
  const pct = Math.min(
    100,
    Math.round((community.keepers / community.goal) * 100)
  );

  const share = async () => {
    setBusy(true);
    try {
      const r = await api.share(shareLine(data, result, stats, community));
      if (r.type === 'shared') {
        setShared(true);
        showToast('Posted to the comments — see how others routed it!');
      } else showToast(r.reason);
    } catch {
      showToast('Could not post the comment');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="result">
      <div className="resultHead">
        <div className="eyebrow">
          {data.dayNumber > 0
            ? `Lightkeeper №${data.dayNumber} · ${data.label}${data.date ? ' · replay' : ''}`
            : data.label}
        </div>
        <div className="stars" aria-label={`${result.stars} of 3 stars`}>
          {[0, 1, 2].map((k) => (
            <span
              key={k}
              className={k < result.stars ? 'on' : ''}
              style={{ animationDelay: `${k * 140}ms` }}
            >
              <Star on={k < result.stars} />
            </span>
          ))}
        </div>
        <h1>
          {result.stars === 3
            ? 'Perfect light'
            : result.stars === 2
              ? 'Bright work'
              : 'Harbor lit'}
        </h1>
        <p className="sub">
          {result.mirrors} mirrors (par {data.puzzle.par}) ·{' '}
          {fmtTime(result.ms)}
          {result.rank > 0 && (
            <>
              {' '}
              · keeper <b>№{result.rank}</b>{' '}
              {data.date ? 'that day' : 'tonight'}
            </>
          )}
        </p>
      </div>

      <div className="miniBoard">
        <Board puzzle={data.puzzle} placement={placement} won compact reveal />
      </div>

      <section className="card">
        <div className="row between">
          <span className="label">
            {data.date ? 'That harbor' : "Tonight's harbor"}
          </span>
          <span className="label">
            {community.keepers} / {community.goal} keepers
          </span>
        </div>
        <div className="progress">
          <div style={{ width: `${pct}%` }} />
        </div>
        <div className="histo" aria-label="Mirrors used by the community">
          {keys.map((k) => (
            <div key={k} className={`bar ${k === result.mirrors ? 'me' : ''}`}>
              <span className="n">{k}</span>
              <div
                className="fill"
                style={{
                  width: `${Math.max(6, ((hist[String(k)] ?? 0) / max) * 100)}%`,
                }}
              >
                {hist[String(k)]}
              </div>
            </div>
          ))}
          <div className="histoCap">mirrors used by keepers</div>
        </div>
      </section>

      {!guest && (
        <section className="card statsRow">
          <div>
            <b>
              {stats.streak} <FlameIcon />
            </b>
            <span>streak</span>
          </div>
          <div>
            <b>{stats.bestStreak}</b>
            <span>best</span>
          </div>
          <div>
            <b>{stats.played}</b>
            <span>lit</span>
          </div>
          <div>
            <b>{stats.perfect}</b>
            <span>perfect</span>
          </div>
        </section>
      )}

      {community.top.length > 0 && (
        <section className="card">
          <button
            className="toggle"
            onClick={() => setShowTop((v) => !v)}
            aria-expanded={showTop}
          >
            <span className="label">Top keepers</span>
            <span className="label">{showTop ? 'Hide' : 'Show'}</span>
          </button>
          {showTop && (
            <ol className="top">
              {community.top.map((t, k) => (
                <li key={t.name}>
                  <span className="pos">{k + 1}</span>
                  {t.avatar ? (
                    <img src={t.avatar} alt="" />
                  ) : (
                    <span className="ava" />
                  )}
                  <span className="name">u/{t.name}</span>
                  <span className="meta">
                    {t.mirrors} <MirrorIcon size={13} /> · {fmtTime(t.ms)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      <div className="actions">
        {guest && (
          <p className="guest">
            Log in to Reddit to save your streak and join the leaderboard.
          </p>
        )}
        {!guest && (
          <button className="primary" onClick={share} disabled={busy || shared}>
            <ShareIcon />{' '}
            {shared ? 'Shared to the thread' : 'Share my result as a comment'}
          </button>
        )}
        <div className="row gap">
          {result.stars < 3 && (
            <button className="ghost" onClick={onReplay}>
              Chase par ({data.puzzle.par})
            </button>
          )}
          {onArchive && (
            <button className="ghost" onClick={onArchive}>
              <ArchiveIcon /> Past harbors
            </button>
          )}
          {workshopUrl && (
            <button className="ghost" onClick={() => navigateTo(workshopUrl)}>
              Build a harbor
            </button>
          )}
        </div>
        <p className="next">
          {data.dayNumber > 0 ? (
            <>
              {data.date ? (
                'Replays never touch your streak.'
              ) : (
                <>
                  Next harbor in {untilNext()}. Your flair now shows your
                  streak.
                </>
              )}
            </>
          ) : (
            <>Thanks for playing a keeper-made harbor</>
          )}
        </p>
      </div>
    </div>
  );
}
