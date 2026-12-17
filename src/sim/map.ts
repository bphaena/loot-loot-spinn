// Builds the floors: fight floors (with bathrooms and a boss room), the rest floor and the Ballers Club.

import { TILE } from '../data/balance';
import { BOSS_ROOM, BOSS_ROOMS, type FloorDef } from '../data/floors';
import type { Rng } from './rng';
import { T_BATH, T_BOSS, T_FLOOR, T_MIRROR, T_SOLID, T_TABLE, T_WALL, T_WRAP, type Bathroom, type Floor, type Prop } from './types';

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
  if (t === T_WALL || t === T_SOLID || t === T_MIRROR) return 9999;
  if (t === T_TABLE) return TABLE_HEIGHT;
  return 0;
}
export function isSafeTile(t: number): boolean {
  return t === T_BATH || t === T_WRAP;
}
export const center = (t: number) => t * TILE + TILE / 2;

/** Is this world position inside the floor's boss room? */
export function inBossRoom(f: Floor, x: number, y: number): boolean {
  const b = f.bossRoom;
  if (!b) return false;
  const tx = x / TILE, ty = y / TILE;
  return tx >= b.tx && tx < b.tx + b.tw && ty >= b.ty && ty < b.ty + b.th;
}

export function buildFloor(def: FloorDef, index: number, rng: Rng, ids: { next: () => number }): Floor {
  const w = def.width, h = def.height;
  const tiles = new Uint8Array(w * h);
  const set = (x: number, y: number, t: number) => { tiles[y * w + x] = t; };
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? T_WALL : tiles[y * w + x]);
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
  /** a prop two tiles wide, centred on the seam between them */
  const addWide = (kind: Prop['kind'], tx: number, ty: number): Prop => {
    const p = addProp(kind, tx, ty);
    set(tx + 1, ty, T_SOLID);
    p.x += TILE / 2;
    return p;
  };
  const addCashier = (tx: number, ty: number) => {
    for (let x = tx; x < tx + 4; x++) set(x, ty, T_SOLID);
    const c = addProp('cashier', tx + 1, ty);
    c.x += TILE / 2;
  };
  const bathrooms: Bathroom[] = [];
  const wraps: Floor['wraps'] = [];
  const midX = Math.floor(w / 2);
  const floor: Floor = { def, index, w, h, tiles, props, bathrooms, wraps, spawn: { x: center(midX), y: center(h - 3) }, time: 0, spawnT: 0, objectiveDone: false, bossAwake: false, gate: [], mirrors: [], gateClosed: false, fightT: 0 };

  // Elevator up at the top, arrival pad at the bottom.
  addProp('elevator', midX, 0, false);
  addProp('arrival', midX, h - 2, false);

  if (def.kind === 'fight') {
    // D3 — up to two bathrooms, one on the west wall and one on the east wall.
    const count = Math.min(def.maxBathrooms ?? 2, rng.chance(0.75) ? 2 : 1);
    const sides: ('west' | 'east')[] = rng.chance(0.5) ? ['west', 'east'] : ['east', 'west'];
    const cy = Math.floor(h / 2) + rng.int(-6, 6);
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

    // The boss room: a big walled room in the far (top) part of the floor with one door on its south side.
    if (def.boss) {
      const size = BOSS_ROOMS[def.boss] ?? BOSS_ROOMS.groom;
      const bw = size.width, bh = size.height;
      let bx = rng.int(12, w - 13 - bw);
      const by = rng.int(8, Math.max(8, Math.floor(h * 0.42) - bh));
      // keep the way from the elevator down into the hall open
      if (Math.abs(bx + bw / 2 - midX) < bw / 2 + 4) bx = bx + bw / 2 < midX ? Math.max(8, midX - bw - 5) : Math.min(w - 9 - bw, midX + 5);
      for (let y = by - 1; y <= by + bh; y++) for (let x = bx - 1; x <= bx + bw; x++) {
        const inside = x >= bx && x < bx + bw && y >= by && y < by + bh;
        set(x, y, inside ? T_BOSS : T_WALL);
      }
      const d0 = bx + Math.floor((bw - BOSS_ROOM.doorWidth) / 2);
      for (let x = d0; x < d0 + BOSS_ROOM.doorWidth; x++) { set(x, by + bh, T_BOSS); floor.gate.push((by + bh) * w + x); }
      floor.bossRoom = { tx: bx, ty: by, tw: bw, th: bh, doorX: center(d0 + 1), doorY: center(by + bh) };
      const cx = bx + Math.floor(bw / 2), cy = by + Math.floor(bh / 2);
      const pillar = (x: number, y: number) => set(x, y, T_WALL);
      const table = (x: number, y: number) => { set(x, y, T_TABLE); set(x + 1, y, T_TABLE); };
      if (def.boss === 'pitboss') {
        // four big pillars to break up his charge
        for (const [px, py] of [[bx + 6, by + 5], [bx + bw - 8, by + 5], [bx + 6, by + bh - 7], [bx + bw - 8, by + bh - 7]]) { pillar(px, py); pillar(px + 1, py); pillar(px, py + 1); pillar(px + 1, py + 1); }
      } else if (def.boss === 'bigpharma') {
        // two rows of pillars: the only cover from his lasers
        for (const px of [bx + 5, bx + bw - 6]) { pillar(px, by + 6); pillar(px, by + bh - 7); }
        // and four mirrors: stand by one and his laser bounces back at him
        for (const [mx, my] of [[cx - 1, by + 6], [cx - 1, by + bh - 7], [bx + 9, cy], [bx + bw - 10, cy]]) { set(mx, my, T_MIRROR); floor.mirrors.push({ tx: mx, ty: my, cd: 0 }); }
      } else if (def.boss === 'speeddealer') {
        // card tables (shots fly over them) and a pillar in each corner
        for (const [px, py] of [[bx + 4, by + 4], [bx + bw - 5, by + 4], [bx + 4, by + bh - 5], [bx + bw - 5, by + bh - 5]]) pillar(px, py);
        table(cx - 6, cy - 3); table(cx + 5, cy - 3); table(cx - 6, cy + 3); table(cx + 5, cy + 3);
      } else {
        // the wedding reception: banquet tables and a couple of pillars
        pillar(bx + 6, cy); pillar(bx + bw - 7, cy);
        for (const tx of [bx + 3, bx + 9, bx + bw - 11, bx + bw - 5]) { table(tx, by + 4); table(tx, by + bh - 5); }
      }
      addProp('bossSign', d0 - 1, by + bh, false);
      addProp('bossSign', d0 + BOSS_ROOM.doorWidth, by + bh, false);
    }

    const br = floor.bossRoom;
    const keepClear = (tx: number, ty: number) =>
      (Math.abs(tx - midX) < 5 && (ty > h - 8 || ty < 6)) || // spawn + elevator
      (!!br && tx >= br.tx - 3 && tx <= br.tx + br.tw + 2 && ty >= br.ty - 3 && ty <= br.ty + br.th + 6) ||
      bathrooms.some((b) => tx >= b.tx - 5 && tx <= b.tx + b.tw + 4 && ty >= b.ty - 2 && ty <= b.ty + b.th + 1) ||
      wraps.some((wr) => Math.abs(ty - wr.ty) < 2 && Math.abs(tx - wr.tx) < 6);

    // Free-standing wall sections break the big hall into areas. Each keeps a 2-tile gap
    // from everything else, so they can never seal anything off.
    for (let i = 0; i < (def.partitions ?? 0); i++) {
      for (let tries = 0; tries < 30; tries++) {
        const horiz = rng.chance(0.5), len = rng.int(6, 14);
        const pw = horiz ? len : 1, ph = horiz ? 1 : len;
        const px = rng.int(4, w - 5 - pw), py = rng.int(4, h - 5 - ph);
        let ok = true;
        for (let y = py - 2; y < py + ph + 2 && ok; y++) for (let x = px - 2; x < px + pw + 2; x++) if (get(x, y) !== T_FLOOR || keepClear(x, y)) { ok = false; break; }
        if (!ok) continue;
        for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) set(x, y, T_WALL);
        break;
      }
    }

    // Casino furniture on a coarse grid so there is always a way around it.
    for (let gy = 3; gy < h - 4; gy += 4) for (let gx = 3; gx < w - 4; gx += 4) {
      const tx = gx + rng.int(0, 1), ty = gy + rng.int(0, 1);
      if (keepClear(tx, ty) || get(tx, ty) !== T_FLOOR || get(tx + 1, ty) !== T_FLOOR) continue;
      const roll = rng.next();
      if (roll < 0.26) { set(tx, ty, T_TABLE); set(tx + 1, ty, T_TABLE); }
      else if (roll < 0.4) { addProp('slotDecor', tx, ty); addProp('slotDecor', tx + 1, ty); }
    }
    // Gear slot machines out on the open floor (risky to use mid-fight), spread apart.
    const placed: { tx: number; ty: number }[] = [];
    for (let n = 0; n < (def.gearSlots ?? 1); n++) {
      for (let tries = 0; tries < 300; tries++) {
        const tx = rng.int(8, w - 9), ty = rng.int(8, h - 10);
        if (get(tx, ty) !== T_FLOOR || get(tx, ty + 1) !== T_FLOOR || keepClear(tx, ty)) continue;
        if (placed.some((s) => Math.hypot(s.tx - tx, s.ty - ty) < 22)) continue;
        addProp('slot', tx, ty);
        placed.push({ tx, ty });
        break;
      }
    }
  } else if (def.kind === 'rest') {
    // cashier top-left, gear slot machine top-right, a blackjack table in the middle
    addCashier(3, 3);
    addProp('slot', w - 5, 3);
    addWide('blackjack', midX - 1, 8);
    set(4, 11, T_TABLE); set(5, 11, T_TABLE); set(w - 6, 11, T_TABLE); set(w - 5, 11, T_TABLE);
  } else {
    // The Ballers Club: cashier, a row of gear slot machines, two blackjack tables
    addCashier(3, 3);
    for (const sx of [w - 10, w - 8, w - 6, w - 4]) addProp('slot', sx, 3);
    addWide('blackjack', 8, 10);
    addWide('blackjack', w - 10, 10);
    for (const [tx, ty] of [[4, 15], [w - 6, 15], [midX - 6, 14], [midX + 5, 14]]) { set(tx, ty, T_TABLE); set(tx + 1, ty, T_TABLE); }
    const sign = addProp('clubSign', midX, 0, false);
    sign.x -= TILE * 6;
  }
  return floor;
}

/** Elevator door position in world pixels (the doorway is cut into the top wall). */
export function elevatorOf(f: Floor): Prop {
  return f.props.find((p) => p.kind === 'elevator')!;
}

/** A random open floor position (not a safe room, boss room or furniture). */
export function randomOpenSpot(f: Floor, rng: Rng): { x: number; y: number } {
  for (let i = 0; i < 500; i++) {
    const tx = rng.int(1, f.w - 2), ty = rng.int(1, f.h - 2);
    if (tileAt(f, tx, ty) === T_FLOOR) return { x: center(tx), y: center(ty) };
  }
  return { ...f.spawn };
}
