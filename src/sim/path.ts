// Path-finding for enemies, so they walk around walls and furniture instead of pushing into them.
// For each player we keep a "distance to the player" number for every nearby tile; an enemy that
// cannot see its target simply steps to whichever neighbouring tile has the lower number.

import { TILE } from '../data/balance';
import { isSafeTile, tileAt, tileAtWorld, tileHeight } from './map';
import type { Enemy, Floor, Player, World } from './types';

const REACH = 140; // tiles: how far from a player the field is worked out (the whole floor)
const REFRESH = 0.3; // seconds between updates

interface Field { floor: Floor; tx: number; ty: number; at: number; dist: Int16Array }
const fields = new WeakMap<World, Map<number, Field>>();

const walkable = (f: Floor, tx: number, ty: number) => { const t = tileAt(f, tx, ty); return tileHeight(t) === 0 && !isSafeTile(t); };

/** Big enemies (wider than a tile) need a path that stays one tile clear of every obstacle. */
function roomy(f: Floor, tx: number, ty: number): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!walkable(f, tx + dx, ty + dy)) return false;
  return true;
}

function fieldFor(w: World, p: Player, big: boolean): Field {
  let m = fields.get(w);
  if (!m) { m = new Map(); fields.set(w, m); }
  const f = w.floor;
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  const key = p.id * 2 + (big ? 1 : 0);
  let fl = m.get(key);
  if (fl && fl.floor === f && ((fl.tx === tx && fl.ty === ty) || w.time - fl.at < REFRESH)) return fl;
  const dist = new Int16Array(f.w * f.h).fill(-1);
  let q = [tx + ty * f.w];
  dist[q[0]] = 0;
  for (let d = 1; d <= REACH && q.length; d++) {
    const next: number[] = [];
    for (const i of q) {
      const x = i % f.w, y = (i - x) / f.w;
      for (let k = 0; k < 4; k++) {
        const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        const ni = nx + ny * f.w;
        if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h || dist[ni] >= 0 || !(big ? roomy(f, nx, ny) : walkable(f, nx, ny))) continue;
        dist[ni] = d; next.push(ni);
      }
    }
    q = next;
  }
  fl = { floor: f, tx, ty, at: w.time, dist };
  m.set(key, fl);
  return fl;
}

/** Can something at ground level walk in a straight line from a to b? */
export function clearLine(f: Floor, ax: number, ay: number, bx: number, by: number): boolean {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(d / 20);
  for (let i = 1; i < n; i++) {
    const t = tileAtWorld(f, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n);
    if (tileHeight(t) > 0 || isSafeTile(t)) return false;
  }
  return true;
}

/** The direction an enemy should walk to get to a player: straight if the way is clear, around obstacles if not. */
export function dirToPlayer(w: World, e: Enemy, p: Player, radius = 13): { x: number; y: number } {
  const f = w.floor;
  const straight = () => { const d = Math.hypot(p.x - e.x, p.y - e.y) || 1; return { x: (p.x - e.x) / d, y: (p.y - e.y) / d }; };
  const big = radius > 20;
  if (big) {
    // a wide body needs a clear lane, not just a clear line
    const d = Math.hypot(p.x - e.x, p.y - e.y) || 1, ox = (-(p.y - e.y) / d) * radius, oy = ((p.x - e.x) / d) * radius;
    if (clearLine(f, e.x + ox, e.y + oy, p.x + ox, p.y + oy) && clearLine(f, e.x - ox, e.y - oy, p.x - ox, p.y - oy) && clearLine(f, e.x, e.y, p.x, p.y)) return straight();
  } else if (clearLine(f, e.x, e.y, p.x, p.y)) return straight();
  const fl = fieldFor(w, p, big);
  const tx = Math.floor(e.x / TILE), ty = Math.floor(e.y / TILE);
  const here = fl.dist[tx + ty * f.w];
  let best = here < 0 ? 32767 : here, bx = -1, by = -1;
  for (let k = 0; k < 4; k++) {
    const nx = tx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = ty + (k === 2 ? 1 : k === 3 ? -1 : 0);
    const v = nx < 0 || ny < 0 || nx >= f.w || ny >= f.h ? -1 : fl.dist[nx + ny * f.w];
    if (v >= 0 && v < best) { best = v; bx = nx; by = ny; }
  }
  if (bx < 0) return straight(); // too far away or boxed in: just head toward them
  const gx = (bx + 0.5) * TILE - e.x, gy = (by + 0.5) * TILE - e.y;
  // aim at the middle of the next tile, nudged toward the middle of the current one so corners are not clipped
  const cx = (tx + 0.5) * TILE - e.x, cy = (ty + 0.5) * TILE - e.y;
  const vx = gx + cx * 0.6, vy = gy + cy * 0.6;
  const d = Math.hypot(vx, vy) || 1;
  return { x: vx / d, y: vy / d };
}
