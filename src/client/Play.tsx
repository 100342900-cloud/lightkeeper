import { useEffect, useMemo, useRef, useState } from 'react';
import { showToast } from '@devvit/web/client';
import { Board } from './components/Board';
import { lanternCount, trace, isSolved, type Placement } from '../shared/puzzle';
import type { InitResponse, SolveResponse } from '../shared/api';
import { api } from './lib/api';
import { fmtTime } from './lib/format';

type Props = { data: InitResponse; onSolved: (r: Extract<SolveResponse, { type: 'solved' }>, placement: Placement) => void; onBack?: (() => void) | undefined };

const SEEN_KEY = 'lightkeeper:onboarded';

export function Play({ data, onSolved, onBack }: Props) {
  const { puzzle } = data;
  const [placement, setPlacement] = useState<Placement>({});
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [won, setWon] = useState(false);
  const [, setSending] = useState(false);
  const [onboarded, setOnboarded] = useState(() => {
    try {
      return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [history, setHistory] = useState<Placement[]>([]);
  const wonRef = useRef(false);

  const tr = useMemo(() => trace(puzzle, placement), [puzzle, placement]);
  const total = lanternCount(puzzle);
  const used = Object.keys(placement).length;
  const left = puzzle.budget - used;

  useEffect(() => {
    if (!start || won) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [start, won]);

  // Contextual first-time hint: the first empty water tile the beam crosses.
  const hintCell = !onboarded && used === 0 ? (tr.order.find((i) => puzzle.cells[i]!.t === 'empty') ?? null) : null;

  const tap = (i: number) => {
    if (won) return;
    if (!start) setStart(Date.now());
    const cur = placement[i];
    const next: Placement = { ...placement };
    if (!cur) {
      if (left <= 0) {
        showToast('Out of mirrors — tap a mirror to turn or remove it');
        return;
      }
      next[i] = '/';
    } else if (cur === '/') next[i] = '\\';
    else delete next[i];
    if (!onboarded) {
      setOnboarded(true);
      try {
        localStorage.setItem(SEEN_KEY, '1');
      } catch {
        /* storage may be unavailable */
      }
    }
    setHistory((h) => [...h, placement]);
    setPlacement(next);
  };

  useEffect(() => {
    if (wonRef.current || !isSolved(puzzle, placement)) return;
    wonRef.current = true;
    setWon(true);
    const ms = Date.now() - (start ?? Date.now());
    if ('vibrate' in navigator) navigator.vibrate?.([30, 40, 60]);
    setSending(true);
    const go = async () => {
      try {
        const r = await api.solve(placement, ms);
        await new Promise((res) => setTimeout(res, 1100)); // let the harbor glow
        if (r.type === 'solved') onSolved(r, placement);
        else {
          showToast(r.reason);
          wonRef.current = false;
          setWon(false);
        }
      } catch {
        showToast('Connection lost — your light is safe, try again');
        wonRef.current = false;
        setWon(false);
      } finally {
        setSending(false);
      }
    };
    void go();
  }, [placement, puzzle, start, onSolved]);

  const undo = () => {
    if (won || !history.length) return;
    setPlacement(history[history.length - 1]!);
    setHistory((h) => h.slice(0, -1));
  };
  const reset = () => {
    if (won) return;
    setHistory((h) => [...h, placement]);
    setPlacement({});
  };

  const elapsed = start ? (won ? now - start : now - start) : 0;

  return (
    <div className="play">
      <header className="hud">
        {onBack ? (
          <button className="ghost small" onClick={onBack} aria-label="Back">
            ←
          </button>
        ) : (
          <span />
        )}
        <div className="hudTitle">
          <div className="eyebrow">{data.dayNumber > 0 ? `Lightkeeper #${data.dayNumber}` : 'Community harbor'}</div>
          <div className="hudLabel">{data.dayNumber > 0 ? data.label : puzzle.title || data.label}</div>
        </div>
        <div className="timer" aria-label="time">
          {fmtTime(elapsed)}
        </div>
      </header>

      <div className="chips" aria-live="polite">
        <span className={`chip ${tr.litLanterns.size === total ? 'gold' : ''}`}>
          <i className="dot lantern" /> {tr.litLanterns.size}/{total} lit
        </span>
        <span className={`chip ${left === 0 ? 'warn' : ''}`}>
          <i className="dot mirror" /> {left} {left === 1 ? 'mirror' : 'mirrors'} left
        </span>
        <span className="chip muted">par {puzzle.par}</span>
      </div>

      <div className="boardWrap">
        <Board puzzle={puzzle} placement={placement} won={won} hintCell={hintCell} onCell={tap} />
        {hintCell !== null && (
          <div className="hint" role="status">
            Tap the water to drop a mirror · tap again to turn it
          </div>
        )}
        {won && <div className="banner">Harbor lit!</div>}
      </div>

      <footer className="tools">
        <button className="ghost" onClick={undo} disabled={!history.length || won}>
          Undo
        </button>
        <button className="ghost" onClick={reset} disabled={!used || won}>
          Clear
        </button>
      </footer>
    </div>
  );
}
