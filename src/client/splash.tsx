import './index.css';
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/familjen-grotesk';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { InitResponse } from '../shared/api';
import { api } from './lib/api';
import { starStr, untilNext } from './lib/format';

// 40 windows across the little town; they light up as the community solves.
const WINDOWS = Array.from({ length: 40 }, (_, k) => {
  const col = k % 20;
  const row = Math.floor(k / 20);
  const h = [70, 92, 64, 108, 80, 96, 60, 88, 74, 100, 66, 90, 78, 104, 62, 86, 72, 98, 68, 84][col]!;
  return { x: 18 + col * 19 + (row ? 6 : 0), y: 300 - h + 14 + row * 22, k };
});

export const Splash = () => {
  const [d, setD] = useState<InitResponse | null>(null);
  useEffect(() => {
    api.init().then(setD).catch(() => undefined);
    // Warm the cache for the expanded view so the first tap on "Light the harbor" opens instantly.
    for (const u of ['/game.html', '/game.js', '/jsx-runtime.js', '/jsx-runtime.css']) fetch(u).catch(() => undefined);
  }, []);
  const keepers = d?.community.keepers ?? 0;
  const litWindows = Math.min(WINDOWS.length, Math.round((keepers / (d?.community.goal ?? 100)) * WINDOWS.length) + (keepers > 0 ? 1 : 0));
  const done = !!d?.today;
  const isWorkshop = d?.post.kind === 'workshop';
  const isUgc = d?.post.kind === 'ugc';

  return (
    <div className="splash">
      <svg className="scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0a1824" />
            <stop offset="1" stopColor="#1d3c4f" />
          </linearGradient>
          <linearGradient id="beamG" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#f5d58f" stopOpacity="0.75" />
            <stop offset="1" stopColor="#f5d58f" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill="url(#sky)" />
        {Array.from({ length: 28 }).map((_, k) => (
          <circle key={k} cx={(k * 137) % 400} cy={(k * 53) % 150} r={k % 5 === 0 ? 1.6 : 0.9} fill="#fff" opacity={0.35 + ((k * 7) % 5) / 10} className="star" style={{ animationDelay: `${(k % 7) * 0.4}s` }} />
        ))}
        <g className="sweep">
          <path d="M262,116 L520,60 L520,176 Z" fill="url(#beamG)" />
        </g>
        <path d="M0,250 Q80,232 160,246 T400,240 L400,300 L0,300 Z" fill="#12293a" />
        {/* town */}
        {[70, 92, 64, 108, 80, 96, 60, 88, 74, 100, 66, 90, 78, 104, 62, 86, 72, 98, 68, 84].map((h, k) => (
          <rect key={k} x={12 + k * 19} y={300 - h} width="17" height={h} rx="2" fill="#0b1a28" />
        ))}
        {WINDOWS.map((w) => (
          <rect key={w.k} x={w.x} y={w.y} width="6" height="7" rx="1" className={w.k < litWindows ? 'win on' : 'win'} style={{ transitionDelay: `${w.k * 30}ms` }} />
        ))}
        {/* lighthouse */}
        <g transform="translate(262,0)">
          <path d="M-12,232 L-8,124 L8,124 L12,232 Z" fill="#efe9dc" />
          <path d="M-10.5,190 L10.5,190 L10,174 L-10,174 Z" fill="#c8553d" />
          <path d="M-9.4,152 L9.4,152 L9,138 L-9,138 Z" fill="#c8553d" />
          <rect x="-9" y="108" width="18" height="16" rx="2" fill="#f5cc7a" />
          <path d="M-12,108 L0,96 L12,108 Z" fill="#26384a" />
        </g>
        <path d="M0,268 Q100,256 200,268 T400,264 L400,300 L0,300 Z" fill="#0e1c2a" />
      </svg>

      <div className="splashCard">
        <div className="eyebrow">{isWorkshop ? 'Lightkeeper Workshop' : isUgc ? 'Keeper-made harbor' : d ? `№${d.dayNumber} · ${d.label}${d.author ? ` · harbor by u/${d.author}` : ''}` : 'Lightkeeper'}</div>
        <h1 className="logo">Lightkeeper</h1>
        <p className="pitch">{isWorkshop ? 'Design a harbor. Publish it. Watch other keepers try to beat your par.' : 'Bend the lighthouse beam with mirrors. Light every lantern in the harbor.'}</p>
        {!isWorkshop && (
          <p className="community">
            {keepers > 0 ? (
              <>
                <b>{keepers}</b> {keepers === 1 ? 'keeper has' : 'keepers have'} lit the harbor tonight
              </>
            ) : (
              <>The harbor is dark. Be the first keeper tonight.</>
            )}
          </p>
        )}
        <button className="primary big" onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
          {isWorkshop ? 'Open the Workshop' : done ? `See your harbor ${starStr(d!.today!.stars)}` : 'Light the harbor'}
        </button>
        {d && !isWorkshop && (
          <div className="meta">
            {d.stats.streak > 0 ? `${d.stats.streak}-day streak · ` : ''}
            par {d.puzzle.par} · new harbor in {untilNext()}
          </div>
        )}
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
