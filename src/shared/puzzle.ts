// Lightkeeper — core puzzle model, beam simulation, solver and daily generator.
// Pure TypeScript, shared by client (live beam preview) and server (verification).

export type Dir = 0 | 1 | 2 | 3; // 0=up 1=right 2=down 3=left
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;

export type Cell =
  | { t: 'empty' }
  | { t: 'rock' }
  | { t: 'lantern' }
  | { t: 'mirror'; m: '/' | '\\'; fixed: true }
  | { t: 'prism' }; // fixed splitter: beam continues straight AND splits left/right

export type Source = { x: number; y: number; dir: Dir };

export type Puzzle = {
  id: string; // e.g. "2026-12-01" or "ugc:abc"
  w: number;
  h: number;
  cells: Cell[]; // row-major
  sources: Source[]; // lighthouses sit on the border, beam enters grid at (x,y) heading dir
  budget: number; // max mirrors the player may place
  par: number; // minimum mirrors needed (computed)
  title?: string;
  author?: string;
};

export type Placement = Record<number, '/' | '\\'>; // cell index -> mirror

export type Segment = { x1: number; y1: number; x2: number; y2: number };
export type TraceResult = {
  lit: Set<number>; // cells the beam passes through
  litLanterns: Set<number>;
  segments: Segment[]; // in cell-center coordinates, for rendering
  order: number[]; // cell indices in visit order (deterministic)
};

const reflect = (m: '/' | '\\', d: Dir): Dir => {
  // '/' : up->right, right->up, down->left, left->down
  if (m === '/') return ([1, 0, 3, 2] as const)[d];
  // '\' : up->left, left->up, down->right, right->down
  return ([3, 2, 1, 0] as const)[d];
};

export const idx = (p: Pick<Puzzle, 'w'>, x: number, y: number) => y * p.w + x;

export function trace(p: Puzzle, place: Placement): TraceResult {
  const lit = new Set<number>();
  const litLanterns = new Set<number>();
  const segments: Segment[] = [];
  const order: number[] = [];
  const seen = new Set<string>(); // (cell,dir) loop guard
  const stack: { x: number; y: number; dir: Dir; sx: number; sy: number }[] = [];
  for (const s of p.sources) {
    // start half a cell outside the grid so the beam visibly leaves the lighthouse
    stack.push({ x: s.x, y: s.y, dir: s.dir, sx: s.x - DX[s.dir] * 0.5, sy: s.y - DY[s.dir] * 0.5 });
  }
  while (stack.length) {
    const b = stack.shift()!;
    let { x, y, dir } = b;
    let sx = b.sx;
    let sy = b.sy;
    for (;;) {
      if (x < 0 || y < 0 || x >= p.w || y >= p.h) {
        segments.push({ x1: sx, y1: sy, x2: x - DX[dir] * 0.5, y2: y - DY[dir] * 0.5 });
        break;
      }
      const key = `${x},${y},${dir}`;
      if (seen.has(key)) {
        segments.push({ x1: sx, y1: sy, x2: x, y2: y });
        break;
      }
      seen.add(key);
      const i = idx(p, x, y);
      const c = p.cells[i]!;
      if (c.t === 'rock') {
        segments.push({ x1: sx, y1: sy, x2: x - DX[dir] * 0.45, y2: y - DY[dir] * 0.45 });
        break;
      }
      if (!lit.has(i)) order.push(i);
      lit.add(i);
      if (c.t === 'lantern') litLanterns.add(i);
      const pm = place[i];
      const mirror = c.t === 'mirror' ? c.m : c.t === 'empty' ? pm : undefined;
      if (mirror) {
        segments.push({ x1: sx, y1: sy, x2: x, y2: y });
        dir = reflect(mirror, dir);
        sx = x;
        sy = y;
      } else if (c.t === 'prism') {
        segments.push({ x1: sx, y1: sy, x2: x, y2: y });
        const l = ((dir + 3) % 4) as Dir;
        const r = ((dir + 1) % 4) as Dir;
        stack.push({ x: x + DX[l], y: y + DY[l], dir: l, sx: x, sy: y });
        stack.push({ x: x + DX[r], y: y + DY[r], dir: r, sx: x, sy: y });
        sx = x;
        sy = y;
      }
      x += DX[dir];
      y += DY[dir];
    }
  }
  return { lit, litLanterns, segments, order };
}

export const lanternCount = (p: Puzzle) => p.cells.filter((c) => c.t === 'lantern').length;

export function isSolved(p: Puzzle, place: Placement): boolean {
  const n = Object.keys(place).length;
  if (n > p.budget) return false;
  for (const k of Object.keys(place)) {
    const c = p.cells[Number(k)];
    if (!c || c.t !== 'empty') return false;
  }
  return trace(p, place).litLanterns.size === lanternCount(p);
}

/**
 * Exact minimum-mirror solver. Mirrors only matter on lit cells, so we branch on the
 * first undecided empty cell along the (deterministic) beam order: pass, '/', '\'.
 * Returns the minimal placement or null if none within maxMirrors.
 */
export function solve(p: Puzzle, maxMirrors: number, nodeLimit = 400_000): Placement | null {
  const total = lanternCount(p);
  for (let k = 0; k <= maxMirrors; k++) {
    let nodes = 0;
    const decided = new Set<number>();
    const place: Placement = {};
    const dfs = (left: number): boolean => {
      if (++nodes > nodeLimit) return false;
      const tr = trace(p, place);
      if (tr.litLanterns.size === total) return true;
      if (left === 0) return false;
      const next = tr.order.find((i) => p.cells[i]!.t === 'empty' && !decided.has(i));
      if (next === undefined) return false;
      decided.add(next);
      for (const m of ['/', '\\'] as const) {
        place[next] = m;
        if (dfs(left - 1)) return true;
        delete place[next];
      }
      // pass through: mark decided and continue
      if (dfs(left)) return true;
      decided.delete(next);
      return false;
    };
    if (dfs(k)) return { ...place };
  }
  return null;
}

/** Count distinct placements of exactly k mirrors that solve the puzzle (capped). */
export function countSolutions(p: Puzzle, k: number, cap = 50): number {
  const total = lanternCount(p);
  let count = 0;
  const decided = new Set<number>();
  const place: Placement = {};
  const dfs = (left: number) => {
    if (count >= cap) return;
    const tr = trace(p, place);
    if (tr.litLanterns.size === total) {
      if (left === 0) count++;
      if (left === 0) return;
    }
    if (left === 0) return;
    const next = tr.order.find((i) => p.cells[i]!.t === 'empty' && !decided.has(i));
    if (next === undefined) return;
    decided.add(next);
    for (const m of ['/', '\\'] as const) {
      place[next] = m;
      dfs(left - 1);
      delete place[next];
    }
    dfs(left);
    decided.delete(next);
  };
  dfs(k);
  return count;
}

// ---------- deterministic RNG ----------
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ---------- daily generator ----------
export type DayRecipe = {
  size: number;
  mirrors: number; // solution mirrors (par target)
  lanterns: number;
  rocks: number;
  fixedMirrors: number;
  prism: boolean;
  label: string; // shown on the start card
  maxSolutions: number; // tighter = fewer alternative par routes = harder
};

// Difficulty curve over the week (UTC weekday). Sunday is "Community Night" (UGC) with a fallback.
export const WEEK: Record<number, DayRecipe> = {
  1: { size: 6, mirrors: 2, lanterns: 3, rocks: 3, fixedMirrors: 0, prism: false, maxSolutions: 8, label: 'Calm Monday' },
  2: { size: 6, mirrors: 3, lanterns: 3, rocks: 4, fixedMirrors: 1, prism: false, maxSolutions: 6, label: 'Breezy Tuesday' },
  3: { size: 7, mirrors: 3, lanterns: 4, rocks: 5, fixedMirrors: 1, prism: false, maxSolutions: 4, label: 'Choppy Wednesday' },
  4: { size: 7, mirrors: 3, lanterns: 4, rocks: 5, fixedMirrors: 0, prism: true, maxSolutions: 4, label: 'Prism Thursday' },
  5: { size: 7, mirrors: 4, lanterns: 5, rocks: 6, fixedMirrors: 1, prism: true, maxSolutions: 3, label: 'Squall Friday' },
  6: { size: 8, mirrors: 5, lanterns: 5, rocks: 8, fixedMirrors: 2, prism: true, maxSolutions: 2, label: 'Storm Saturday' },
  0: { size: 7, mirrors: 4, lanterns: 4, rocks: 6, fixedMirrors: 1, prism: true, maxSolutions: 3, label: 'Community Sunday' },
};

export function weekdayOf(dateKey: string): number {
  return new Date(`${dateKey}T12:00:00Z`).getUTCDay();
}

/**
 * Generate a puzzle by "walking" a beam from a border lighthouse and placing the
 * solution mirrors at turns, lanterns on the path, then decoy rocks/fixed mirrors off
 * the path. Verified with the exact solver; par is the true minimum.
 */
export function generate(dateKey: string, recipe = WEEK[weekdayOf(dateKey)]!): Puzzle {
  for (let attempt = 0; attempt < 4000; attempt++) {
    const rnd = mulberry32(hashString(`${dateKey}#${attempt}`));
    const p = tryGenerate(dateKey, recipe, rnd);
    if (p) return p;
  }
  throw new Error(`generator failed for ${dateKey}`);
}

function tryGenerate(id: string, r: DayRecipe, rnd: () => number): Puzzle | null {
  const w = r.size;
  const h = r.size;
  const cells: Cell[] = Array.from({ length: w * h }, () => ({ t: 'empty' }) as Cell);
  const ri = (n: number) => Math.floor(rnd() * n);
  // lighthouse on left or top edge
  const side = ri(4) as Dir; // beam direction into the grid
  let x: number, y: number;
  if (side === 1) { x = 0; y = 1 + ri(h - 2); }
  else if (side === 3) { x = w - 1; y = 1 + ri(h - 2); }
  else if (side === 2) { x = 1 + ri(w - 2); y = 0; }
  else { x = 1 + ri(w - 2); y = h - 1; }
  const source: Source = { x, y, dir: side };
  const path: number[] = [];
  const turns: { i: number; m: '/' | '\\' }[] = [];
  const used = new Set<number>();
  let dir: Dir = side;
  let mirrorsLeft = r.mirrors;
  let prismPlaced = !r.prism;
  let steps = 0;
  while (x >= 0 && y >= 0 && x < w && y < h && steps < w * h) {
    const i = y * w + x;
    if (used.has(i)) return null;
    used.add(i);
    path.push(i);
    steps++;
    const runLen = path.length;
    const canTurn = mirrorsLeft > 0 && runLen > 1 && rnd() < 0.42;
    if (!prismPlaced && runLen > 3 && rnd() < 0.25) {
      // prism: beam continues straight; side branches are extra coverage
      cells[i] = { t: 'prism' };
      prismPlaced = true;
    } else if (canTurn) {
      const turnRight = rnd() < 0.5;
      const nd = ((dir + (turnRight ? 1 : 3)) % 4) as Dir;
      const m = reflectFor(dir, nd);
      turns.push({ i, m });
      dir = nd;
      mirrorsLeft--;
    }
    x += DX[dir];
    y += DY[dir];
  }
  if (mirrorsLeft > 0 || !prismPlaced) return null;
  const sol: Placement = {};
  for (const t of turns) sol[t.i] = t.m;
  // lanterns: on lit cells not used by mirrors/prism, prefer later in the beam (forces the whole route)
  const p0: Puzzle = { id, w, h, cells, sources: [source], budget: r.mirrors, par: r.mirrors };
  const tr0 = trace(p0, sol);
  const cand = tr0.order.filter((i) => cells[i]!.t === 'empty' && sol[i] === undefined && i !== path[0]);
  if (cand.length < r.lanterns + 2) return null;
  // the last lit cell of the main path must be a lantern so every mirror is necessary-ish
  const chosen = new Set<number>();
  const tail = cand.slice(-Math.max(3, Math.floor(cand.length / 3)));
  chosen.add(tail[tail.length - 1 - ri(2)]!);
  let guard = 0;
  while (chosen.size < r.lanterns && guard++ < 200) chosen.add(cand[ri(cand.length)]!);
  for (const i of chosen) cells[i] = { t: 'lantern' };
  // decoys off the lit set
  const off = cells.map((_, i) => i).filter((i) => !tr0.lit.has(i) && cells[i]!.t === 'empty');
  const pick = () => off.splice(ri(off.length), 1)[0];
  for (let k = 0; k < r.rocks && off.length; k++) cells[pick()!] = { t: 'rock' };
  for (let k = 0; k < r.fixedMirrors && off.length; k++) cells[pick()!] = { t: 'mirror', m: rnd() < 0.5 ? '/' : '\\', fixed: true };
  const p: Puzzle = { id, w, h, cells, sources: [source], budget: r.mirrors + 1, par: r.mirrors };
  if (!isSolved({ ...p, budget: 99 }, sol)) return null;
  const best = solve(p, r.mirrors);
  if (!best) return null;
  const par = Object.keys(best).length;
  if (par < Math.max(1, r.mirrors - 1)) return null; // too easy: reject
  if (solve(p, 0)) return null;
  if (countSolutions(p, par, r.maxSolutions + 1) > r.maxSolutions) return null;
  return { ...p, par, budget: par + 2 }; // par+2 so every star tier is reachable: par=3★, par+1=2★, par+2=1★
}

function reflectFor(from: Dir, to: Dir): '/' | '\\' {
  return reflect('/', from) === to ? '/' : '\\';
}

/** Strip nothing secret: the puzzle itself carries no solution. Validate a user-made puzzle. */
export function validateCustom(p: Puzzle): { ok: true; par: number } | { ok: false; reason: string } {
  if (p.w < 4 || p.w > 9 || p.h < 4 || p.h > 9) return { ok: false, reason: 'Grid must be 4–9 cells wide' };
  if (p.cells.length !== p.w * p.h) return { ok: false, reason: 'Bad grid' };
  if (p.sources.length < 1 || p.sources.length > 2) return { ok: false, reason: 'Place one or two lighthouses' };
  const n = lanternCount(p);
  if (n < 1) return { ok: false, reason: 'Add at least one lantern' };
  if (n > 8) return { ok: false, reason: 'Too many lanterns (max 8)' };
  if (p.budget < 1 || p.budget > 6) return { ok: false, reason: 'Mirror budget must be 1–6' };
  const best = solve(p, p.budget, 250_000);
  if (!best) return { ok: false, reason: 'No solution within the mirror budget' };
  const par = Object.keys(best).length;
  if (par === 0) return { ok: false, reason: 'Already lit without mirrors — make it trickier' };
  return { ok: true, par };
}

export type Stars = 0 | 1 | 2 | 3;
export const starsFor = (par: number, used: number): Stars => (used <= par ? 3 : used === par + 1 ? 2 : 1);
