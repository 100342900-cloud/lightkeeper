import { useMemo } from 'react';
import { DX, DY, trace, type Placement, type Puzzle } from '../../shared/puzzle';

export const CELL = 100;
export const MARGIN = 96;

type Props = {
  puzzle: Puzzle;
  placement: Placement;
  won?: boolean;
  hintCell?: number | null;
  onCell?: (i: number) => void;
  editor?: boolean;
  onEdge?: (x: number, y: number) => void; // editor: clicking the margin places a lighthouse
  compact?: boolean;
};

const lanternPath = 'M-14,-18 L14,-18 L18,14 L-18,14 Z';

export function Board({ puzzle, placement, won, hintCell, onCell, editor, onEdge, compact }: Props) {
  const tr = useMemo(() => trace(puzzle, placement), [puzzle, placement]);
  const W = puzzle.w * CELL + MARGIN * 2;
  const H = puzzle.h * CELL + MARGIN * 2;
  const cx = (x: number) => MARGIN + x * CELL + CELL / 2;
  const cy = (y: number) => MARGIN + y * CELL + CELL / 2;
  const beamD = tr.segments.map((s) => `M${cx(s.x1)},${cy(s.y1)} L${cx(s.x2)},${cy(s.y2)}`).join(' ');

  return (
    <svg
      className={`board ${won ? 'won' : ''} ${compact ? 'compact' : ''}`}
      viewBox={`0 0 ${W} ${H}`}
      role="grid"
      aria-label={`Harbor ${puzzle.w} by ${puzzle.h}. ${tr.litLanterns.size} lanterns lit.`}
    >
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="9" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="softglow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <radialGradient id="lampLit" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="55%" stopColor="#ffc857" />
          <stop offset="100%" stopColor="#e8871e" />
        </radialGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#13294b" />
          <stop offset="100%" stopColor="#0b1a33" />
        </linearGradient>
        <linearGradient id="mirrorG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f4f7fb" />
          <stop offset="50%" stopColor="#9fb3c8" />
          <stop offset="100%" stopColor="#e6edf5" />
        </linearGradient>
        <pattern id="waves" width="60" height="24" patternUnits="userSpaceOnUse">
          <path d="M0 12 Q15 4 30 12 T60 12" fill="none" stroke="#ffffff" strokeOpacity="0.045" strokeWidth="2" />
        </pattern>
      </defs>

      <rect x="0" y="0" width={W} height={H} rx="36" fill="url(#water)" />
      <rect x="0" y="0" width={W} height={H} rx="36" fill="url(#waves)" className="waves" />

      {/* editor: clickable margins for lighthouses */}
      {editor &&
        Array.from({ length: puzzle.w }).flatMap((_, x) => [
          <rect key={`et${x}`} className="edge" x={MARGIN + x * CELL + 8} y={8} width={CELL - 16} height={MARGIN - 16} rx="14" onClick={() => onEdge?.(x, -1)} />,
          <rect key={`eb${x}`} className="edge" x={MARGIN + x * CELL + 8} y={MARGIN + puzzle.h * CELL + 8} width={CELL - 16} height={MARGIN - 16} rx="14" onClick={() => onEdge?.(x, puzzle.h)} />,
        ])}
      {editor &&
        Array.from({ length: puzzle.h }).flatMap((_, y) => [
          <rect key={`el${y}`} className="edge" x={8} y={MARGIN + y * CELL + 8} width={MARGIN - 16} height={CELL - 16} rx="14" onClick={() => onEdge?.(-1, y)} />,
          <rect key={`er${y}`} className="edge" x={MARGIN + puzzle.w * CELL + 8} y={MARGIN + y * CELL + 8} width={MARGIN - 16} height={CELL - 16} rx="14" onClick={() => onEdge?.(puzzle.w, y)} />,
        ])}

      {/* tiles */}
      {puzzle.cells.map((c, i) => {
        const x = i % puzzle.w;
        const y = Math.floor(i / puzzle.w);
        const lit = tr.lit.has(i);
        const interactive = !!onCell && (editor || c.t === 'empty');
        return (
          <g
            key={i}
            className={`tile ${interactive ? 'interactive' : ''} ${lit ? 'lit' : ''}`}
            role="gridcell"
            tabIndex={interactive ? 0 : -1}
            aria-label={`${c.t}${placement[i] ? ' mirror' : ''} at column ${x + 1}, row ${y + 1}`}
            onClick={interactive ? () => onCell!(i) : undefined}
            onKeyDown={
              interactive
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onCell!(i);
                    }
                  }
                : undefined
            }
          >
            <rect x={MARGIN + x * CELL + 4} y={MARGIN + y * CELL + 4} width={CELL - 8} height={CELL - 8} rx="18" className="tileBg" />
            {hintCell === i && <rect x={MARGIN + x * CELL + 4} y={MARGIN + y * CELL + 4} width={CELL - 8} height={CELL - 8} rx="18" className="hintPulse" />}
          </g>
        );
      })}

      {/* beam */}
      <g className="beam" pointerEvents="none">
        <path d={beamD} stroke="#ffcf6b" strokeOpacity="0.35" strokeWidth="26" strokeLinecap="round" fill="none" filter="url(#softglow)" />
        <path d={beamD} stroke="#ffd98a" strokeWidth="10" strokeLinecap="round" fill="none" filter="url(#glow)" />
        <path d={beamD} stroke="#fffbe8" strokeWidth="3.5" strokeLinecap="round" fill="none" className="beamCore" />
      </g>

      {/* pieces */}
      <g pointerEvents="none">
        {puzzle.cells.map((c, i) => {
          const x = cx(i % puzzle.w);
          const y = cy(Math.floor(i / puzzle.w));
          if (c.t === 'rock')
            return (
              <g key={i} transform={`translate(${x},${y})`}>
                <path d="M-34,22 L-26,-12 L-6,-30 L18,-24 L34,4 L28,26 Z" fill="#33415c" stroke="#4d5d7e" strokeWidth="4" strokeLinejoin="round" />
                <path d="M-26,-12 L-6,-30 L18,-24 L4,-6 Z" fill="#4d5d7e" />
              </g>
            );
          if (c.t === 'lantern') {
            const on = tr.litLanterns.has(i);
            return (
              <g key={i} transform={`translate(${x},${y})`} className={`lantern ${on ? 'on' : ''}`}>
                {on && <circle r="44" fill="#ffc857" opacity="0.35" filter="url(#softglow)" className="halo" />}
                <rect x="-3" y="14" width="6" height="22" rx="3" fill="#6b7a99" />
                <path d="M-10,-26 L10,-26 L6,-34 L-6,-34 Z" fill="#8392b3" />
                <path d={lanternPath} fill={on ? 'url(#lampLit)' : '#1f2d4d'} stroke={on ? '#ffe2a1' : '#55688f'} strokeWidth="4" strokeLinejoin="round" />
                <path d="M-18,14 L18,14 L14,20 L-14,20 Z" fill="#8392b3" />
                {!on && <circle r="4" cy="-2" fill="#55688f" />}
              </g>
            );
          }
          if (c.t === 'prism')
            return (
              <g key={i} transform={`translate(${x},${y})`}>
                <path d="M0,-34 L30,0 L0,34 L-30,0 Z" fill="#7fd1d8" fillOpacity="0.35" stroke="#b8f2f5" strokeWidth="4" strokeLinejoin="round" />
                <path d="M0,-34 L30,0 L0,0 Z" fill="#ffffff" fillOpacity="0.25" />
              </g>
            );
          const m = c.t === 'mirror' ? c.m : placement[i];
          if (!m) return null;
          const fixed = c.t === 'mirror';
          const rot = m === '/' ? -45 : 45;
          return (
            <g key={i} transform={`translate(${x},${y}) rotate(${rot})`} className={fixed ? 'mirror fixed' : 'mirror placed'}>
              <rect x="-40" y="-7" width="80" height="14" rx="7" fill={fixed ? '#5c6b88' : 'url(#mirrorG)'} stroke={fixed ? '#8b9abb' : '#ffffff'} strokeWidth="2.5" />
              {fixed && <circle r="5" fill="#2a3756" />}
              {!fixed && <rect x="-30" y="-3" width="26" height="3" rx="1.5" fill="#ffffff" opacity="0.9" />}
            </g>
          );
        })}
      </g>

      {/* lighthouses */}
      {puzzle.sources.map((s, k) => {
        const x = cx(s.x - DX[s.dir]);
        const y = cy(s.y - DY[s.dir]);
        const rot = s.dir * 90; // lamp faces the beam direction
        return (
          <g key={k} transform={`translate(${x},${y})`} pointerEvents="none" className="lighthouse">
            <g transform={`rotate(${rot}) translate(0,10) rotate(${-rot})`}>
              <circle r="34" fill="#ffd98a" opacity="0.25" filter="url(#softglow)" />
              <path d="M-16,30 L-11,-14 L11,-14 L16,30 Z" fill="#f2efe8" stroke="#c9c2b3" strokeWidth="3" />
              <path d="M-14,16 L14,16 L13,6 L-13,6 Z" fill="#d1495b" />
              <path d="M-13,-2 L13,-2 L12,-10 L-12,-10 Z" fill="#d1495b" />
              <rect x="-12" y="-28" width="24" height="14" rx="3" fill="#ffd98a" stroke="#fff3cf" strokeWidth="2" />
              <path d="M-15,-28 L0,-40 L15,-28 Z" fill="#2b3a5c" />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
