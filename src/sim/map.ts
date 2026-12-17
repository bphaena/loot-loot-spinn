// Builds the floors: fight floors (with bathrooms), the rest floor and the boss floor.

import { TILE } from '../data/balance';
import type { FloorDef } from '../data/floors';
import type { Rng } from './rng';
import { T_BATH, T_FLOOR, T_SOLID, T_TABLE, T_WALL, T_WRAP, type Bathroom, type Floor, type Prop } from './types';

export const TABLE_HEIGHT = 16;

export function tileAt(f: Floor, tx: number, ty: number): number {
  if (tx < 0 || ty < 0 || tx >= f.w || ty >= f.h) return T_WALL;
  return f.tiles[ty * f.w + tx];
}
export function tileAtWorld(f: Floor, x: number, y: number): number {
  return tileAt(f, Math.floor(x / TILE), Math.floor(y / TILE));
}
/** How tall the ground/obstacle is on a tile. Walls are "infinitely" tall. */
export function tileHeight(t: number): number {
  if (t === T_WALL || t === T_SOLID) return 9999;
  if (t === T_TABLE) return TABLE_HEIGHT;
  return 0;
}
export function isSafeTile(t: number): boolean {
  return t === T_BATH || t === T_WRAP;
}
export const center = (t: number) => t * TILE + TILE / 2;

export function buildFloor(def: FloorDef, index: number, rng: Rng, ids: { next: () => number }): Floor {
  const w = def.width, h = def.height;
  const tiles = new Uint8Array(w * h);
  const set = (x: number, y: number, t: number) => { tiles[y * w + x] = t; };
  const get = (x: number, y: number) => tiles[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, x === 0 || y === 0 || x === w - 1 || y === h - 1 ? T_WALL : T_FLOOR);

  const props: Prop[] = [];
  const addProp = (kind: Prop['kind'], tx: number, ty: number, solid = true): Prop => {
    const p: Prop = { id: ids.next(), kind, x: center(tx), y: center(ty) };
    if (kind === 'slot') { p.spinT = 0; p.pending = null; p.lastFeature = false; }
    if (kind === 'elevator') p.open = false;
    if (solid) set(tx, ty, T_SOLID);
    props.push(p);
    return p;
  };
  const bathrooms: Bathroom[] = [];
  const wraps: Floor['wraps'] = [];
  const midX = Math.floor(w / 2);
  const floor: Floor = { def, index, w, h, tiles, props, bathrooms, wraps, spawn: { x: center(midX), y: center(h - 3) }, time: 0, spawnT: 0, objectiveDone: false };

  // Elevator up at the top, arrival pad at the bottom.
  addProp('elevator', midX, 0, false);
  addProp('arrival', midX, h - 2, false);

  if (def.kind === 'fight') {
    // D3 — up to two bathrooms, one on the west wall and one on the east wall.
    const count = Math.min(def.maxBathrooms ?? 2, rng.chance(0.75) ? 2 : 1);
    const sides: ('west' | 'east')[] = rng.chance(0.5) ? ['west', 'east'] : ['east', 'west'];
    const cy = Math.floor(h / 2) + rng.int(-4, 4);
    for (let i = 0; i < 2; i++) {
      const side = sides[i];
      const hasRoom = i < count;
      const wx = side === 'west' ? 0 : w - 1;
      set(wx, cy, T_WRAP);
      wraps.push({ tx: wx, ty: cy, side });
      if (!hasRoom) continue;
      // room interior is 4 wide x 5 tall, hugging the outer wall
      const x0 = side === 'west' ? 1 : w - 5;
      const y0 = cy - 2;
      for (let y = y0 - 1; y <= y0 + 5; y++) for (let x = x0 - 1; x <= x0 + 4; x++) {
        if (x <= 0 || x >= w - 1) continue;
        const inside = x >= x0 && x < x0 + 4 && y >= y0 && y < y0 + 5;
        set(x, y, inside ? T_BATH : T_WALL);
      }
      // the door facing the casino floor
      const doorX = side === 'west' ? x0 + 4 : x0 - 1;
      set(doorX, cy, T_BATH);
      bathrooms.push({ side, tx: x0, ty: y0, tw: 4, th: 5 });
      // a gear slot machine and a sink inside
      addProp('slot', side === 'west' ? x0 + 1 : x0 + 2, y0);
      addProp('sink', side === 'west' ? x0 + 3 : x0, y0 + 4);
      const sign = addProp('bathSign', doorX, cy - 1, false);
      sign.y -= 8;
    }

    // Casino furniture on a coarse grid so there is always a way around it.
    const keepClear = (tx: number, ty: number) =>
      (Math.abs(tx - midX) < 4 && (ty > h - 7 || ty < 5)) || // spawn + elevator
      bathrooms.some((b) => tx >= b.tx - 5 && tx <= b.tx + b.tw + 4 && ty >= b.ty - 2 && ty <= b.ty + b.th + 1) ||
      wraps.some((wr) => Math.abs(ty - wr.ty) < 2 && Math.abs(tx - wr.tx) < 6);
    for (let gy = 3; gy < h - 4; gy += 4) for (let gx = 3; gx < w - 4; gx += 4) {
      const tx = gx + rng.int(0, 1), ty = gy + rng.int(0, 1);
      if (keepClear(tx, ty) || get(tx, ty) !== T_FLOOR || get(tx + 1, ty) !== T_FLOOR) continue;
      const roll = rng.next();
      if (roll < 0.3) { set(tx, ty, T_TABLE); set(tx + 1, ty, T_TABLE); }
      else if (roll < 0.48) { addProp('slotDecor', tx, ty); addProp('slotDecor', tx + 1, ty); }
    }
    // One gear slot machine out on the open floor (risky to use mid-fight).
    for (let tries = 0; tries < 200; tries++) {
      const tx = midX + rng.int(-8, 8), ty = Math.floor(h / 2) + rng.int(-5, 5);
      if (get(tx, ty) === T_FLOOR && get(tx, ty + 1) === T_FLOOR && !keepClear(tx, ty)) { addProp('slot', tx, ty); break; }
    }
  } else if (def.kind === 'rest') {
    // cashier booth top-left, gear slot machine top-right
    for (let x = 3; x <= 6; x++) set(x, 3, T_SOLID);
    const c = addProp('cashier', 4, 3);
    c.x += TILE / 2;
    addProp('slot', w - 5, 3);
    set(4, 8, T_TABLE); set(5, 8, T_TABLE); set(w - 6, 8, T_TABLE); set(w - 5, 8, T_TABLE);
  } else {
    // boss arena: four pillars
    for (const [px, py] of [[6, 5], [w - 7, 5], [6, h - 7], [w - 7, h - 7]]) set(px, py, T_WALL);
    set(midX - 3, Math.floor(h / 2), T_TABLE); set(midX + 3, Math.floor(h / 2), T_TABLE);
  }
  return floor;
}

/** Elevator door position in world pixels (the doorway is cut into the top wall). */
export function elevatorOf(f: Floor): Prop {
  return f.props.find((p) => p.kind === 'elevator')!;
}

/** A random open floor position (not safe room, not furniture). */
export function randomOpenSpot(f: Floor, rng: Rng): { x: number; y: number } {
  for (let i = 0; i < 500; i++) {
    const tx = rng.int(1, f.w - 2), ty = rng.int(1, f.h - 2);
    if (tileAt(f, tx, ty) === T_FLOOR) return { x: center(tx), y: center(ty) };
  }
  return { ...f.spawn };
}
