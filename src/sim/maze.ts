// Lays out a fight floor as a maze that is fun to be lost in.
//
// The floor is cut into a loose grid of cells. Some cells are merged into rooms (that is where the fights
// are), the rest become wide hallways, and a random maze joins everything up. Then it is made fair:
//   - loops: any two neighbouring places that would be a long walk apart get a doorway between them
//   - every dead end left over is short and has something worth finding in it (a "nook")
//   - cracked walls: shortcuts you smash open, and one hidden vault that can only be reached through them
// Only tiles and plans are made here; map.ts puts the machines and signs in.

import { MAZE, TILE } from '../data/balance';
import type { Rng } from './rng';
import { T_FLOOR, T_SOLID, T_TABLE, T_WALL, T_CRACK, type CrackWall } from './types';

/** A rectangle of floor, in tiles (walls not included). */
export interface Area { tx: number; ty: number; tw: number; th: number }

export interface MazeInput {
  w: number; h: number;
  tiles: Uint8Array;
  xs: number[]; ys: number[]; // the grid: walls run along these columns and rows
  blocked: Area[]; // places the maze must go around (boss room, bathrooms), interiors in tiles
  lobbies: Area[]; // places that must be open floor (where you arrive, the elevator, the boss room door)
  noVault: Area[]; // places a vault may not be
  twist: number; // 0 = open and roomy, 1 = as winding as it gets
  nooks: number; // how many dead ends to keep
}
export interface MazePlan {
  rooms: Area[]; // the merged rooms, lobbies not included
  halls: Area[]; // hallway cells
  nooks: Area[];
  vaults: Area[];
  cracks: CrackWall[];
  machines: { tx: number; ty: number }[]; // where a decorative slot machine should stand
}

/** Splits a..b into even steps of about one maze cell. Returns the lines after a, up to and including b. */
export function gridLines(a: number, b: number): number[] {
  if (b <= a) return [];
  const n = Math.max(1, Math.round((b - a) / MAZE.cell)), out: number[] = [];
  for (let i = 1; i <= n; i++) out.push(a + Math.round(((b - a) * i) / n));
  return out;
}

interface Edge { a: number; b: number; ca: number; cb: number; vertical: boolean; line: number; from: number; to: number; open: boolean; crack: boolean }

export function carveMaze(m: MazeInput, rng: Rng): MazePlan {
  const { w, h, tiles, xs, ys } = m;
  const cols = xs.length - 1, rows = ys.length - 1, n = cols * rows;
  const set = (x: number, y: number, t: number) => { tiles[y * w + x] = t; };
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? T_WALL : tiles[y * w + x]);
  const cellArea = (c: number): Area => { const i = c % cols, j = (c - i) / cols; return { tx: xs[i] + 1, ty: ys[j] + 1, tw: xs[i + 1] - xs[i] - 1, th: ys[j + 1] - ys[j] - 1 }; };
  const touches = (a: Area, b: Area) => a.tx < b.tx + b.tw && b.tx < a.tx + a.tw && a.ty < b.ty + b.th && b.ty < a.ty + a.th;
  const near = (c: number): number[] => { const i = c % cols, j = (c - i) / cols, out: number[] = []; if (i > 0) out.push(c - 1); if (i < cols - 1) out.push(c + 1); if (j > 0) out.push(c - cols); if (j < rows - 1) out.push(c + cols); return out; };

  // ---- which place each cell belongs to (-1 = not part of the maze)
  const node = new Int32Array(n).fill(-2);
  const nodes: { cells: number[]; kind: 'lobby' | 'room' | 'hall' }[] = [];
  const addNode = (cells: number[], kind: 'lobby' | 'room' | 'hall') => { for (const c of cells) node[c] = nodes.length; nodes.push({ cells, kind }); };
  for (let c = 0; c < n; c++) if (m.blocked.some((b) => touches(cellArea(c), b))) node[c] = -1;
  for (const l of m.lobbies) {
    const cells: number[] = [];
    for (let c = 0; c < n; c++) if (node[c] === -2 && touches(cellArea(c), l)) cells.push(c);
    if (cells.length) addNode(cells, 'lobby');
  }

  // a vault: one sealed cell. Everything else must still be joined up without it.
  const vaults: Area[] = [], vaultCells: number[] = [];
  const allJoined = () => {
    const start = node.findIndex((v) => v !== -1), seen = new Set([start]), q = [start];
    while (q.length) for (const o of near(q.pop()!)) if (node[o] !== -1 && !seen.has(o)) { seen.add(o); q.push(o); }
    return seen.size === node.reduce((s, v) => s + (v !== -1 ? 1 : 0), 0);
  };
  for (let tries = 0; tries < 60 && vaults.length < MAZE.vaults; tries++) {
    const c = rng.int(0, n - 1), a = cellArea(c);
    if (node[c] !== -2 || near(c).length < 3 || near(c).some((o) => node[o] === -1) || m.noVault.some((b) => touches(a, b))) continue;
    node[c] = -1;
    if (!allJoined()) { node[c] = -2; continue; }
    vaults.push(a); vaultCells.push(c);
  }

  // rooms: blocks of cells knocked together
  const free = node.reduce((s, v) => s + (v === -2 ? 1 : 0), 0);
  let want = free * (MAZE.roomShare[0] + (MAZE.roomShare[1] - MAZE.roomShare[0]) * m.twist);
  for (let tries = 0; tries < 400 && want > 0; tries++) {
    const [rw, rh] = rng.pick(MAZE.roomSizes), i0 = rng.int(0, cols - rw), j0 = rng.int(0, rows - rh), cells: number[] = [];
    if (i0 < 0 || j0 < 0) continue;
    for (let j = j0; j < j0 + rh; j++) for (let i = i0; i < i0 + rw; i++) cells.push(j * cols + i);
    // rooms keep a hallway between each other
    if (cells.some((c) => node[c] !== -2 || near(c).some((o) => node[o] >= 0 && nodes[node[o]].kind === 'room'))) continue;
    addNode(cells, 'room');
    want -= cells.length;
  }
  for (let c = 0; c < n; c++) if (node[c] === -2) addNode([c], 'hall');

  // ---- every wall that could have a way through it
  const edges: Edge[] = [], at: Edge[][] = nodes.map(() => []);
  const wallBetween = (ca: number, cb: number) => { // cb is right of or below ca
    const i = ca % cols, j = (ca - i) / cols, vertical = cb === ca + 1;
    return { vertical, line: vertical ? xs[i + 1] : ys[j + 1], from: (vertical ? ys[j] : xs[i]) + 1, to: (vertical ? ys[j + 1] : xs[i + 1]) - 1 };
  };
  for (let c = 0; c < n; c++) for (const o of near(c)) {
    if (o < c || node[c] < 0 || node[o] < 0 || node[c] === node[o]) continue;
    const e: Edge = { a: node[c], b: node[o], ca: c, cb: o, ...wallBetween(c, o), open: false, crack: false };
    edges.push(e); at[e.a].push(e); at[e.b].push(e);
  }
  const other = (e: Edge, v: number) => (e.a === v ? e.b : e.a);
  /** how many different places you can walk to directly */
  const degree = (v: number) => new Set(at[v].filter((e) => e.open).map((e) => other(e, v))).size;
  const distFrom = (v: number): Int32Array => {
    const d = new Int32Array(nodes.length).fill(-1), q = [v];
    d[v] = 0;
    for (let k = 0; k < q.length; k++) for (const e of at[q[k]]) { const o = other(e, q[k]); if (e.open && d[o] < 0) { d[o] = d[q[k]] + 1; q.push(o); } }
    return d;
  };

  // ---- the maze itself: grow from where you arrive. Mostly keep going from the newest place (long winding
  // halls); sometimes branch off an old one.
  const reached = new Set([0]), growing = [0];
  while (growing.length) {
    const k = rng.chance(MAZE.wind[0] + (MAZE.wind[1] - MAZE.wind[0]) * m.twist) ? growing.length - 1 : rng.int(0, growing.length - 1);
    const v = growing[k], ways = at[v].filter((e) => !reached.has(other(e, v)));
    if (!ways.length) { growing.splice(k, 1); continue; }
    const e = rng.pick(ways);
    e.open = true; reached.add(other(e, v)); growing.push(other(e, v));
  }

  // ---- dead ends: keep a few short ones as nooks, open up all the rest
  const isNook = new Set<number>();
  /** steps from a dead end back to somewhere with a choice of ways */
  const depth = (v: number) => { let d = 1, prev = v, cur = other(at[v].find((e) => e.open)!, v); while (degree(cur) === 2) { const nx = at[cur].filter((e) => e.open).map((e) => other(e, cur)).find((o) => o !== prev)!; prev = cur; cur = nx; d++; } return d; };
  const mid = (v: number) => { const a = cellArea(nodes[v].cells[0]); return [a.tx + a.tw / 2, a.ty + a.th / 2]; };
  const order = nodes.map((_, v) => v);
  for (let k = order.length - 1; k > 0; k--) { const r = rng.int(0, k); [order[k], order[r]] = [order[r], order[k]]; }
  for (const v of order) {
    if (isNook.size >= m.nooks || nodes[v].kind !== 'hall' || degree(v) !== 1 || depth(v) > MAZE.nookDepth) continue;
    const [x, y] = mid(v);
    if ([...isNook].some((o) => { const [ox, oy] = mid(o); return Math.hypot(x - ox, y - oy) < MAZE.nookSpacing; })) continue;
    isNook.add(v);
  }
  const mayOpen = (e: Edge) => !e.open && !isNook.has(e.a) && !isNook.has(e.b);
  for (const v of order) {
    if (isNook.has(v) || degree(v) !== 1) continue;
    const d = distFrom(v), now = at[v].find((e) => e.open)!, ways = at[v].filter((e) => mayOpen(e) && other(e, v) !== other(now, v));
    // the way that saves the longest walk
    if (ways.length) ways.reduce((x, e) => (d[other(e, v)] > d[other(x, v)] ? e : x)).open = true;
  }

  // ---- loops: no two places side by side may be more than `detour` places apart on foot
  const detour = Math.round(MAZE.detour[0] + (MAZE.detour[1] - MAZE.detour[0]) * m.twist);
  const worst = (skip: (e: Edge) => boolean): { e: Edge; d: number } | null => {
    let best: { e: Edge; d: number } | null = null;
    for (let v = 0; v < nodes.length; v++) {
      const d = distFrom(v);
      for (const e of at[v]) if (e.a === v && !e.open && !skip(e) && (!best || d[e.b] > best.d)) best = { e, d: d[e.b] };
    }
    return best;
  };
  for (let k = 0; k < 200; k++) {
    const b = worst((e) => !mayOpen(e));
    if (!b || b.d <= detour) break;
    b.e.open = true;
  }

  // any dead end that could not be opened up gets something to find as well
  for (const v of order) if (nodes[v].kind === 'hall' && degree(v) === 1) isNook.add(v);

  // ---- cracked walls, where smashing through saves the most walking
  const cracked: Edge[] = [], wallMid = (e: Edge) => (e.vertical ? [e.line, (e.from + e.to) / 2] : [(e.from + e.to) / 2, e.line]);
  const crowded = (e: Edge) => cracked.some((o) => Math.hypot(wallMid(e)[0] - wallMid(o)[0], wallMid(e)[1] - wallMid(o)[1]) < MAZE.crackSpacing);
  for (let k = 0; k < MAZE.cracks; k++) {
    const b = worst((e) => !mayOpen(e) || crowded(e));
    if (!b || b.d < MAZE.crackSaves) break;
    b.e.crack = true; cracked.push(b.e);
  }
  // the vault is cracked on two sides, so it can be found from either
  for (const c of vaultCells) {
    const sides = near(c).filter((o) => node[o] >= 0 && !isNook.has(node[o]));
    for (let k = 0; k < 2 && sides.length; k++) {
      const o = sides.splice(rng.int(0, sides.length - 1), 1)[0], ca = Math.min(c, o), cb = Math.max(c, o);
      cracked.push({ a: -1, b: -1, ca, cb, ...wallBetween(ca, cb), open: false, crack: true });
    }
  }

  // ---- paint it: walls along every grid line, then cut the ways through
  for (const x of xs) for (let y = 0; y < h; y++) set(x, y, T_WALL);
  for (const y of ys) for (let x = 0; x < w; x++) set(x, y, T_WALL);
  const put = (e: Pick<Edge, 'vertical' | 'line'>, k: number, t: number) => (e.vertical ? set(e.line, k, t) : set(k, e.line, t));
  for (let c = 0; c < n; c++) for (const o of near(c)) if (o > c && node[c] >= 0 && node[c] === node[o]) { const g = wallBetween(c, o); for (let k = g.from; k <= g.to; k++) put(g, k, T_FLOOR); }
  /** the middle of a wall: a doorway three tiles wide */
  const door = (e: Edge) => { const a = Math.floor((e.from + e.to - MAZE.doorWidth + 1) / 2); return [a, a + MAZE.doorWidth - 1]; };
  for (const e of edges) if (e.open) {
    const halls = nodes[e.a].kind === 'hall' && nodes[e.b].kind === 'hall' && !isNook.has(e.a) && !isNook.has(e.b);
    const [a, b] = halls && !rng.chance(MAZE.archChance) ? [e.from, e.to] : door(e);
    for (let k = a; k <= b; k++) put(e, k, T_FLOOR);
  }
  // corner posts with nothing attached to them would just be in the way
  for (let i = 1; i < cols; i++) for (let j = 1; j < rows; j++) if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => get(xs[i] + dx, ys[j] + dy) === T_FLOOR)) set(xs[i], ys[j], T_FLOOR);

  const cracks: CrackWall[] = cracked.map((e) => {
    const [a, b] = door(e), at: number[] = [];
    for (let k = a; k <= b; k++) { put(e, k, T_CRACK); at.push(e.vertical ? k * w + e.line : e.line * w + k); }
    const m0 = (a + b + 1) / 2;
    return { tiles: at, hp: MAZE.crackHits, vertical: e.vertical, x: (e.vertical ? e.line + 0.5 : m0) * TILE, y: (e.vertical ? m0 : e.line + 0.5) * TILE };
  });

  // ---- some walls are not walls: banks of slot machines, and low rows of tables you can see and shoot over
  const machines: MazePlan['machines'] = [];
  for (const e of edges) {
    if (e.open || e.crack) continue;
    const roll = rng.next(), share = e.vertical ? MAZE.machineWalls.vertical : MAZE.machineWalls.horizontal;
    if (roll < share) for (let k = e.from; k <= e.to; k++) { put(e, k, T_SOLID); machines.push(e.vertical ? { tx: e.line, ty: k } : { tx: k, ty: e.line }); }
    else if (!e.vertical && roll < share + MAZE.tableWalls) {
      // tables are two tiles wide, so an odd tile is filled with a machine
      let k = e.from;
      if ((e.to - e.from + 1) % 2) { put(e, k, T_SOLID); machines.push({ tx: k, ty: e.line }); k++; }
      for (; k <= e.to; k++) put(e, k, T_TABLE);
    }
  }
  // machines lined up along the back wall of a hallway, leaving the hallway itself clear
  for (let v = 0; v < nodes.length; v++) {
    if (nodes[v].kind !== 'hall' || isNook.has(v) || !rng.chance(MAZE.machineRows)) continue;
    const a = cellArea(nodes[v].cells[0]);
    if (a.th < 5) continue;
    let solid = true;
    for (let x = a.tx; x < a.tx + a.tw; x++) if (get(x, a.ty - 1) !== T_WALL) solid = false;
    if (solid) for (let x = a.tx + 1; x < a.tx + a.tw - 1; x++) { set(x, a.ty, T_SOLID); machines.push({ tx: x, ty: a.ty }); }
  }

  const union = (cells: number[]): Area => { const p = cellArea(cells[0]), q = cellArea(cells[cells.length - 1]); return { tx: p.tx, ty: p.ty, tw: q.tx + q.tw - p.tx, th: q.ty + q.th - p.ty }; };
  const pickNodes = (ok: (v: number) => boolean) => nodes.map((_, v) => v).filter(ok).map((v) => union(nodes[v].cells));
  return { rooms: pickNodes((v) => nodes[v].kind === 'room'), halls: pickNodes((v) => nodes[v].kind === 'hall' && !isNook.has(v)), nooks: [...isNook].map((v) => union(nodes[v].cells)), vaults, cracks, machines };
}
