import { useState } from 'react';
import { navigateTo, showToast } from '@devvit/web/client';
import { Board } from './components/Board';
import { isSolved, lanternCount, type Cell, type Placement, type Puzzle, type Source } from '../shared/puzzle';
import { api } from './lib/api';
import { EraseIcon, LanternIcon, MirrorIcon, PrismIcon, RockIcon } from './components/Icons';
import type { ReactNode } from 'react';

type Tool = 'lantern' | 'rock' | 'prism' | 'mirror' | 'erase';
const TOOLS: { id: Tool; label: string; icon: ReactNode }[] = [
  { id: 'lantern', label: 'Lantern', icon: <LanternIcon size={24} /> },
  { id: 'rock', label: 'Rock', icon: <RockIcon size={24} /> },
  { id: 'prism', label: 'Prism', icon: <PrismIcon size={24} /> },
  { id: 'mirror', label: 'Fixed mirror', icon: <MirrorIcon size={24} /> },
  { id: 'erase', label: 'Erase', icon: <EraseIcon size={24} /> },
];

const blank = (n: number): Puzzle => ({
  id: 'draft',
  w: n,
  h: n,
  cells: Array.from({ length: n * n }, () => ({ t: 'empty' }) as Cell),
  sources: [{ x: 0, y: Math.floor(n / 2), dir: 1 }],
  budget: 3,
  par: 0,
});

export function Workshop({ username }: { username: string | null }) {
  const [p, setP] = useState<Puzzle>(() => blank(7));
  const [tool, setTool] = useState<Tool>('lantern');
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [placement, setPlacement] = useState<Placement>({});
  const [busy, setBusy] = useState(false);

  const edit = (i: number) => {
    if (testing) {
      const c = p.cells[i]!;
      if (c.t !== 'empty') return;
      const next = { ...placement };
      if (!next[i]) {
        if (Object.keys(next).length >= p.budget) return showToast('Out of mirrors');
        next[i] = '/';
      } else if (next[i] === '/') next[i] = '\\';
      else delete next[i];
      setPlacement(next);
      if (isSolved(p, next)) showToast('Solved! Now check par and publish.');
      return;
    }
    const cells = [...p.cells];
    const cur = cells[i]!;
    if (tool === 'erase') cells[i] = { t: 'empty' };
    else if (tool === 'mirror') cells[i] = cur.t === 'mirror' ? (cur.m === '/' ? { t: 'mirror', m: '\\', fixed: true } : { t: 'empty' }) : { t: 'mirror', m: '/', fixed: true };
    else cells[i] = cur.t === tool ? { t: 'empty' } : ({ t: tool } as Cell);
    setP({ ...p, cells });
    setStatus(null);
  };

  const edge = (x: number, y: number) => {
    if (testing) return;
    const s: Source = y === -1 ? { x, y: 0, dir: 2 } : y === p.h ? { x, y: p.h - 1, dir: 0 } : x === -1 ? { x: 0, y, dir: 1 } : { x: p.w - 1, y, dir: 3 };
    const exists = p.sources.findIndex((o) => o.x === s.x && o.y === s.y && o.dir === s.dir);
    let sources = [...p.sources];
    if (exists >= 0) sources.splice(exists, 1);
    else sources = [...sources, s].slice(-2);
    setP({ ...p, sources });
    setStatus(null);
  };

  const check = async () => {
    setBusy(true);
    try {
      const v = await api.validate(p);
      if (v.ok) {
        setP({ ...p, par: v.par });
        setStatus({ ok: true, text: `Solvable · par ${v.par} of ${p.budget} mirrors` });
      } else setStatus({ ok: false, text: v.reason });
    } catch {
      setStatus({ ok: false, text: 'Could not check right now' });
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    if (!username) return showToast('Log in to publish your harbor');
    setBusy(true);
    try {
      const r = await api.publish({ puzzle: p, title: title.trim() || 'Untitled harbor' });
      if (r.type === 'published') {
        showToast(`Published with par ${r.par}!`);
        navigateTo(r.url);
      } else setStatus({ ok: false, text: r.reason });
    } catch {
      setStatus({ ok: false, text: 'Publishing failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="workshop">
      <header className="hud">
        <span />
        <div className="hudTitle">
          <div className="eyebrow">Lightkeeper Workshop</div>
          <div className="hudLabel">Build a harbor</div>
        </div>
        <span />
      </header>

      {!testing ? (
        <div className="palette" role="toolbar" aria-label="Pieces">
          {TOOLS.map((t) => (
            <button key={t.id} className={`tool ${tool === t.id ? 'active' : ''}`} onClick={() => setTool(t.id)} aria-pressed={tool === t.id}>
              <span className="ico">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="chips">
          <span className="chip gold">Test mode · tap water to place mirrors</span>
        </div>
      )}

      <div className="boardWrap">
        <Board puzzle={p} placement={testing ? placement : {}} onCell={edit} editor={!testing} onEdge={edge} />
      </div>
      {!testing && <p className="tip">Tap the dark border to add or remove a lighthouse (max 2).</p>}

      <div className="wsControls">
        <div className="row between">
          <span className="label">Mirror budget</span>
          <div className="stepper">
            <button className="ghost small" onClick={() => setP({ ...p, budget: Math.max(1, p.budget - 1) })}>
              −
            </button>
            <b>{p.budget}</b>
            <button className="ghost small" onClick={() => setP({ ...p, budget: Math.min(6, p.budget + 1) })}>
              +
            </button>
          </div>
        </div>
        <input className="titleInput" placeholder="Name your harbor (e.g. Foggy Cove)" maxLength={40} value={title} onChange={(e) => setTitle(e.target.value)} />
        {status && <div className={`status ${status.ok ? 'ok' : 'bad'}`}>{status.text}</div>}
        <div className="row gap">
          <button
            className="ghost"
            onClick={() => {
              setTesting(!testing);
              setPlacement({});
            }}
            disabled={lanternCount(p) === 0}
          >
            {testing ? 'Back to editing' : 'Test it'}
          </button>
          <button className="ghost" onClick={check} disabled={busy || lanternCount(p) === 0}>
            Check par
          </button>
          <button className="primary" onClick={publish} disabled={busy || !status?.ok}>
            Publish as a post
          </button>
        </div>
        <p className="fine">Publishing creates a new post in this community under your username. It only happens when you tap Publish.</p>
      </div>
    </div>
  );
}
