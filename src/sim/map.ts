// Builds the floors: fight floors (with bathrooms and a boss room), the rest floor and the Ballers Club.

import { MAZE, TILE } from '../data/balance';
import { BOSS_ROOM, BOSS_ROOMS, type FloorDef } from '../data/floors';
import { carveMaze, gridLines, type Area, type MazePlan } from './maze';
import type { Rng } from './rng';
import { T_BATH, T_BOSS, T_CRACK, T_FLOOR, T_SOLID, T_TABLE, T_WALL, T_WRAP, type Bathroom, type Floor, type Prop } from './types';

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
  if (t === T_WALL || t === T_SOLID || t === T_CRACK) return 9999;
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

/** Steps on foot from every tile to one tile (-1 = no way there). For showing a player the way. */
export function walkField(f: Pick<Floor, 'w' | 'h' | 'tiles'>, tx: number, ty: number): Int16Array {
  const d = new Int16Array(f.w * f.h).fill(-1), q = [ty * f.w + tx];
  d[q[0]] = 0;
  for (let k = 0; k < q.length; k++) for (const o of [1, -1, f.w, -f.w]) {
    const i = q[k] + o; // the outer walls stop this from ever running off the map
    if (d[i] === -1 && tileHeight(f.tiles[i]) === 0 && i >= 0 && i < d.length) { d[i] = d[q[k]] + 1; q.push(i); }
  }
  return d;
}

const within = (a: Area, tx: number, ty: number) => tx >= a.tx && tx < a.tx + a.tw && ty >= a.ty && ty < a.ty + a.th;

/** Is this world position inside a sealed vault? */
export function inVault(f: Floor, x: number, y: number): boolean {
  return f.vaults.some((v) => within(v, x / TILE, y / TILE));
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
  const floor: Floor = { def, index, w, h, tiles, props, bathrooms, wraps, rooms: [], vaults: [], stashes: [], cracks: [], spawn: { x: center(midX), y: center(h - 3) }, time: 0, spawnT: 0, objectiveDone: false, bossAwake: false, gate: [], enemyTotal: 0, gateClosed: false, fightT: 0 };

  // Elevator up at the top, arrival pad at the bottom.
  addProp('elevator', midX, 0, false);
  addProp('arrival', midX, h - 2, false);

  if (def.kind === 'fight') {
    // First decide where the big fixed pieces go, then lay the maze's grid so its walls line up with theirs.
    // The boss room: a big walled room in the far (top) part of the floor with one door on its south side.
    const size = BOSS_ROOMS[def.boss ?? 'groom'] ?? BOSS_ROOMS.groom, bw = size.width, bh = size.height;
    // it stands beside the way down from the elevator, either right against the bathroom column or a hallway away from it
    const left = rng.chance(0.5), hall = 6; // hall = the narrowest gap that still makes a hallway
    const gapMax = left ? midX - 5 - bw - 6 : w - 7 - bw - (midX + 5);
    const gap = rng.chance(0.25) ? 0 : rng.int(hall, Math.max(hall, gapMax));
    const bx = left ? 6 + gap : w - 6 - gap - bw;
    const topMax = Math.max(hall, Math.min(14, Math.floor(h * 0.42) - bh));
    const by = (gap > 0 && rng.chance(0.2) ? 0 : rng.int(hall, topMax)) + 1;
    // D3 — up to two bathrooms, one on the west wall and one on the east wall.
    const count = Math.min(def.maxBathrooms ?? 2, rng.chance(0.75) ? 2 : 1);
    const sides: ('west' | 'east')[] = rng.chance(0.5) ? ['west', 'east'] : ['east', 'west'];
    const between = [0, 1, 2, 3, 4].map((k) => by + bh + k * hall).filter((y) => Math.abs(y + 3 - h / 2) <= 9 && y + hall * 2 < h);
    const bathTop = between.length ? rng.pick(between) : by + bh, cy = bathTop + 3;

    const xs = [0, 5, ...gridLines(5, bx - 1), ...gridLines(bx - 1, bx + bw), ...gridLines(bx + bw, w - 6), w - 1];
    const ys = [0, ...gridLines(0, by - 1), ...gridLines(by - 1, by + bh), ...gridLines(by + bh, bathTop), ...gridLines(bathTop, bathTop + 6), ...gridLines(bathTop + 6, h - 1)];
    const d0 = bx + Math.floor((bw - BOSS_ROOM.doorWidth) / 2);
    const lobbies: Area[] = [
      { tx: midX - 3, ty: h - 5, tw: 7, th: 4 }, // where you arrive
      { tx: midX - 3, ty: 1, tw: 7, th: 3 }, // the elevator
      { tx: d0 - 2, ty: by + bh + 1, tw: BOSS_ROOM.doorWidth + 4, th: 3 }, // outside the boss room
    ];
    const boss: Area = { tx: bx, ty: by, tw: bw, th: bh };
    const baths: Area[] = sides.slice(0, count).map((side) => ({ tx: side === 'west' ? 1 : w - 5, ty: cy - 2, tw: 4, th: 5 }));
    const gearSlots = def.gearSlots ?? 1;
    // Draw several mazes and keep the best: a proper wander to the boss room, but never a slog back to the elevator.
    const twist = def.twist ?? 0, wander = MAZE.wander[0] + (MAZE.wander[1] - MAZE.wander[0]) * twist;
    const maze = () => carveMaze({
      w, h, tiles, xs, ys, blocked: [boss, ...baths], lobbies, twist, nooks: gearSlots + MAZE.stashNooks,
      noVault: [{ tx: 0, ty: cy - 3, tw: 12, th: 7 }, { tx: w - 12, ty: cy - 3, tw: 12, th: 7 }],
    }, rng);
    let plan!: MazePlan, best = Infinity, bestTiles = tiles.slice();
    const blank = tiles.slice(), doorX = d0 + 1, doorY = by + bh + 1;
    for (let k = 0; k < MAZE.drafts; k++) {
      tiles.set(blank);
      const draft = maze(), steps = walkField({ w, h, tiles }, doorX, doorY);
      const there = steps[(h - 3) * w + midX] / (Math.abs(midX - doorX) + h - 3 - doorY), back = steps[w + midX] / (Math.abs(midX - doorX) + doorY - 1);
      const score = Math.abs(there - wander) + Math.max(0, back - MAZE.wayBack) * 2;
      if (score < best) { best = score; plan = draft; bestTiles = tiles.slice(); }
    }
    tiles.set(bestTiles);
    floor.rooms = plan.rooms; floor.vaults = plan.vaults; floor.cracks = plan.cracks;
    for (const q of plan.machines) addProp('slotDecor', q.tx, q.ty);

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

    // the boss room itself
    if (def.boss) {
      for (let y = by - 1; y <= by + bh; y++) for (let x = bx - 1; x <= bx + bw; x++) {
        const inside = x >= bx && x < bx + bw && y >= by && y < by + bh;
        set(x, y, inside ? T_BOSS : T_WALL);
      }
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
        for (const px of [bx + 5, cx - 1, bx + bw - 6]) { pillar(px, by + 6); pillar(px, by + bh - 7); }
        pillar(bx + 9, cy); pillar(bx + bw - 10, cy);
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

    // Furniture in the rooms only, on a coarse grid and clear of the walls, so hallways and doorways stay open.
    for (const r of plan.rooms) for (let gy = r.ty + 2; gy < r.ty + r.th - 2; gy += 3) for (let gx = r.tx + 2; gx < r.tx + r.tw - 3; gx += 4) {
      const roll = rng.next(), tx = Math.min(r.tx + r.tw - 4, gx + rng.int(0, 1));
      if (get(tx, gy) !== T_FLOOR || get(tx + 1, gy) !== T_FLOOR) continue;
      if (roll < 0.24) { set(tx, gy, T_TABLE); set(tx + 1, gy, T_TABLE); }
      else if (roll < 0.36) { addProp('slotDecor', tx, gy); addProp('slotDecor', tx + 1, gy); }
    }

    // Every dead end pays: gear slot machines in some, a stash in the rest and in the vault.
    const mid = (a: Area) => ({ tx: a.tx + Math.floor(a.tw / 2), ty: a.ty + Math.floor(a.th / 2) });
    const placed: { tx: number; ty: number }[] = [];
    const apart = (p: { tx: number; ty: number }) => placed.every((s) => Math.hypot(s.tx - p.tx, s.ty - p.ty) >= 22);
    for (const a of plan.nooks) {
      const p = mid(a);
      if (placed.length < gearSlots && apart(p)) { addProp('slot', p.tx, p.ty); placed.push(p); }
      else floor.stashes.push({ x: center(p.tx), y: center(p.ty), vault: false });
    }
    // not enough dead ends for the machines: the rest stand in hallways
    for (let tries = 0; tries < 300 && placed.length < gearSlots; tries++) {
      const p = mid(rng.pick(plan.halls));
      if (get(p.tx, p.ty) !== T_FLOOR || (!apart(p) && tries < 200) || wraps.some((wr) => Math.abs(wr.tx - p.tx) < 6 && Math.abs(wr.ty - p.ty) < 3)) continue;
      addProp('slot', p.tx, p.ty); placed.push(p);
    }
    for (const a of plan.vaults) { const p = mid(a); floor.stashes.push({ x: center(p.tx), y: center(p.ty), vault: true }); }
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
    if (tileAt(f, tx, ty) === T_FLOOR && !f.vaults.some((v) => within(v, tx, ty))) return { x: center(tx), y: center(ty) };
  }
  return { ...f.spawn };
}
