import { useEffect, useMemo, useRef, useState } from 'react';
import { showToast } from '@devvit/web/client';
import { Board } from './components/Board';
import { BackIcon, ClearIcon, LanternIcon, MirrorIcon, SoundIcon, UndoIcon } from './components/Icons';
import { lanternCount, trace, isSolved, type Placement } from '../shared/puzzle';
import type { InitResponse, SolveResponse } from '../shared/api';
import { api } from './lib/api';
import { fmtTime, twist } from './lib/format';
import { setSound, sfx, soundOn } from './lib/sound';

type Props = { data: InitResponse; onSolved: (r: Extract<SolveResponse, { type: 'solved' }>, placement: Placement) => void; onBack?: (() => void) | undefined };

const SEEN_KEY = 'lightkeeper:onboarded';

export function Play({ data, onSolved, onBack }: Props) {
  const { puzzle } = data;
  const [placement, setPlacement] = useState<Placement>({});
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [won, setWon] = useState(false);
  const [sound, setSoundState] = useState(soundOn);
  const [pop, setPop] = useState<Set<number>>(new Set());
  const [onboarded, setOnboarded] = useState(() => {
    try {
      return localStorage.getItem(SEEN_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [history, setHistory] = useState<Placement[]>([]);
  const wonRef = useRef(false);
  const litRef = useRef<Set<number>>(new Set());

  const tr = useMemo(() => trace(puzzle, placement), [puzzle, placement]);
  const total = lanternCount(puzzle);
  const used = Object.keys(placement).length;
  const left = puzzle.budget - used;

  useEffect(() => {
    if (!start || won) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [start, won]);

  // Newly lit lanterns bounce and chime (rising pentatonic scale, so it's always pleasant).
  useEffect(() => {
    const fresh = [...tr.litLanterns].filter((i) => !litRef.current.has(i));
    litRef.current = new Set(tr.litLanterns);
    if (!fresh.length) return;
    setPop(new Set(fresh));
    if (tr.litLanterns.size < total) sfx.lantern(tr.litLanterns.size - 1);
    const t = setTimeout(() => setPop(new Set()), 700);
    return () => clearTimeout(t);
  }, [tr, total]);

  // First-time hint: the first water tile the beam crosses.
  const hintCell = !onboarded && used === 0 ? (tr.order.find((i) => puzzle.cells[i]!.t === 'empty') ?? null) : null;

  const tap = (i: number) => {
    if (won) return;
    if (!start) setStart(Date.now());
    const cur = placement[i];
    const next: Placement = { ...placement };
    if (!cur) {
      if (left <= 0) {
        showToast('Out of mirrors. Tap a mirror to turn or remove it.');
        return;
      }
      next[i] = '/';
      sfx.place();
    } else if (cur === '/') {
      next[i] = '\\';
      sfx.turn();
    } else {
      delete next[i];
      sfx.remove();
    }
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
    sfx.win();
    const go = async () => {
      try {
        const r = await api.solve(placement, ms, data.date);
        await new Promise((res) => setTimeout(res, 1500)); // let the harbor glow
        if (r.type === 'solved') onSolved(r, placement);
        else {
          showToast(r.reason);
          wonRef.current = false;
          setWon(false);
        }
      } catch {
        showToast('Connection lost. Your light is safe, try again.');
        wonRef.current = false;
        setWon(false);
      }
    };
    void go();
  }, [placement, puzzle, start, onSolved, data.date]);

  const undo = () => {
    if (won || !history.length) return;
    setPlacement(history[history.length - 1]!);
    setHistory((h) => h.slice(0, -1));
    sfx.remove();
  };
  const reset = () => {
    if (won) return;
    setHistory((h) => [...h, placement]);
    setPlacement({});
    sfx.remove();
  };
  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    setSoundState(next);
    if (next) sfx.place();
  };

  const elapsed = start ? now - start : 0;
  const past = !!data.date;

  return (
    <div className="play">
      <header className="hud">
        {onBack ? (
          <button className="iconBtn" onClick={onBack} aria-label="Back">
            <BackIcon />
          </button>
        ) : (
          <span />
        )}
        <div className="hudTitle">
          <div className="eyebrow">{data.dayNumber > 0 ? `Lightkeeper №${data.dayNumber}${past ? ' · replay' : ''}` : 'Community harbor'}</div>
          <div className="hudLabel">{data.dayNumber > 0 ? data.label : puzzle.title || data.label}</div>
          {data.author && <div className="byline">harbor by u/{data.author}</div>}
        </div>
        <div className="hudRight">
          <div className="timer" aria-label="time">
            {fmtTime(elapsed)}
          </div>
          <button className="iconBtn quiet" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? 'Sound on' : 'Sound off'}>
            <SoundIcon on={sound} />
          </button>
        </div>
      </header>

      <div className="chips" aria-live="polite">
        <span className={`chip ${tr.litLanterns.size === total ? 'gold' : ''}`}>
          <LanternIcon size={16} /> {tr.litLanterns.size}/{total} lit
        </span>
        <span className={`chip ${left === 0 ? 'warn' : ''}`}>
          <MirrorIcon size={16} /> {left} {left === 1 ? 'mirror' : 'mirrors'} left
        </span>
        <span className="chip muted">par {puzzle.par}</span>
      </div>

      <p className="twist">{twist(puzzle)}</p>

      <div className="boardWrap">
        <Board puzzle={puzzle} placement={placement} won={won} hintCell={hintCell} onCell={tap} popCells={pop} />
        {hintCell !== null && (
          <div className="hint" role="status">
            Tap the water to drop a mirror. Tap again to turn it.
          </div>
        )}
        {won && <div className="banner">Harbor lit</div>}
      </div>

      <footer className="tools">
        <button className="ghost" onClick={undo} disabled={!history.length || won}>
          <UndoIcon /> Undo
        </button>
        <button className="ghost" onClick={reset} disabled={!used || won}>
          <ClearIcon /> Clear
        </button>
      </footer>
    </div>
  );
}
