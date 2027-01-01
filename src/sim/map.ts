// Builds the floors: themed fight floors (bathrooms, side rooms, a boss room, machines), the rest floor,
// the penthouse, the rollercoaster and the Ballers Club.

import { TILE } from '../data/balance';
import { BOSS_ROOM, BOSS_ROOMS, THEMES, type FloorDef } from '../data/floors';
import { LIVE_GAMES, MACHINES, MACHINE_IDS, type MachineKind } from '../data/machines';
import type { Rng } from './rng';
import { T_BATH, T_BOSS, T_COLD, T_FLOOR, T_SIDE, T_SOLID, T_TABLE, T_WALL, T_WRAP, type Bathroom, type Floor, type Machine, type Prop, type SideRoom } from './types';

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

/** Is this world position inside the floor's boss room? */
export function inBossRoom(f: Floor, x: number, y: number): boolean {
  const b = f.bossRoom;
  if (!b) return false;
  const tx = x / TILE, ty = y / TILE;
  return tx >= b.tx && tx < b.tx + b.tw && ty >= b.ty && ty < b.ty + b.th;
}

export function newMachine(kind: MachineKind): Machine {
  return { kind, bet: 0, free: kind === 'wheel' ? 1 : 0, spins: 0, paidSpins: 0, dry: 0, heat: 0, hot: 0, golden: false, fast: false, stake: 0, doubled: 0, pot: '', busy: 0, busyMax: 1, by: -1, phase: 'idle', show: null, paid: 0, won: 0, msg: '', good: 0, canHold: false, holdReel: 0, wager: 'chips', sel: 0, risk: 0, fed: 0, put: 0 };
}

/** Which side room (if any) is this position inside? */
export function sideRoomAt(f: Floor, x: number, y: number): SideRoom | null {
  const tx = x / TILE, ty = y / TILE;
  return f.sideRooms.find((r) => tx >= r.tx && tx < r.tx + r.tw && ty >= r.ty && ty < r.ty + r.th) ?? null;
}

export const SIDE_SIZE = { w: 32, h: 20 };
/** The rollercoaster track: how far down the floor it runs at each point along it. */
export function railY(x: number): number {
  const t = x / TILE;
  return (14 + Math.sin(t / 9) * 4.2 + Math.sin(t / 23 + 1) * 3.2) * TILE;
}

export function buildFloor(def: FloorDef, index: number, rng: Rng, ids: { next: () => number }): Floor {
  const w = def.width, h = def.height, theme = THEMES[def.theme];
  const tiles = new Uint8Array(w * h);
  const set = (x: number, y: number, t: number) => { if (x >= 0 && y >= 0 && x < w && y < h) tiles[y * w + x] = t; };
  const get = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? T_WALL : tiles[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, x === 0 || y === 0 || x === w - 1 || y === h - 1 ? T_WALL : T_FLOOR);

  const props: Prop[] = [];
  const addProp = (kind: Prop['kind'], tx: number, ty: number, solid = true, o: Partial<Prop> = {}): Prop => {
    const p: Prop = { id: ids.next(), kind, x: center(tx), y: center(ty), ...o };
    if (kind === 'elevator') p.open = false;
    if (solid) set(tx, ty, T_SOLID);
    props.push(p);
    return p;
  };
  /** a prop two tiles wide, centred on the seam between them */
  const addWide = (kind: Prop['kind'], tx: number, ty: number, o: Partial<Prop> = {}): Prop => {
    const p = addProp(kind, tx, ty, true, o);
    set(tx + 1, ty, T_SOLID);
    p.x += TILE / 2;
    return p;
  };
  const addMachine = (kind: MachineKind, tx: number, ty: number) => addWide('machine', tx, ty, { machine: newMachine(kind) });
  const addCashier = (tx: number, ty: number) => {
    for (let x = tx; x < tx + 4; x++) set(x, ty, T_SOLID);
    addProp('cashier', tx + 1, ty).x += TILE / 2;
  };
  /** machines that can turn up here, picked without repeats until they run out */
  const bag: MachineKind[] = [];
  const nextMachine = (): MachineKind => {
    if (!bag.length) bag.push(...MACHINE_IDS.filter((k) => MACHINES[k].weight > 0 && MACHINES[k].minFloor <= index));
    const k = rng.weighted(bag, (id) => MACHINES[id].weight);
    bag.splice(bag.indexOf(k), 1);
    return k;
  };
  const bathrooms: Bathroom[] = [];
  const wraps: Floor['wraps'] = [];
  const midX = Math.floor(w / 2);
  const floor: Floor = {
    def, index, w, h, tiles, props, bathrooms, wraps, sideRooms: [], spots: [], roulette: null, coaster: null, rule: '', next: [],
    spawn: { x: center(midX), y: center(h - 3) }, time: 0, spawnT: 0, objectiveDone: false, bossAwake: false, gate: [], enemyTotal: 0, gateClosed: false, fightT: 0,
  };
  const wall = (x: number, y: number) => set(x, y, T_WALL);
  const table = (x: number, y: number) => { set(x, y, T_TABLE); set(x + 1, y, T_TABLE); };
  const block = (x: number, y: number) => { wall(x, y); wall(x + 1, y); wall(x, y + 1); wall(x + 1, y + 1); };

  /** Carve a walled room and furnish it for its boss. The door is on the south side. */
  const bossRoom = (bx: number, by: number, boss: string) => {
    const { width: bw, height: bh } = BOSS_ROOMS[boss];
    for (let y = by - 1; y <= by + bh; y++) for (let x = bx - 1; x <= bx + bw; x++) set(x, y, x >= bx && x < bx + bw && y >= by && y < by + bh ? T_BOSS : T_WALL);
    const d0 = bx + Math.floor((bw - BOSS_ROOM.doorWidth) / 2);
    for (let x = d0; x < d0 + BOSS_ROOM.doorWidth; x++) { set(x, by + bh, T_BOSS); floor.gate.push((by + bh) * w + x); }
    floor.bossRoom = { tx: bx, ty: by, tw: bw, th: bh, doorX: center(d0 + 1), doorY: center(by + bh) };
    const cx = bx + Math.floor(bw / 2), cy = by + Math.floor(bh / 2);
    /** the same thing in all four corners, this far in */
    const four = (dx: number, dy: number, put: (x: number, y: number) => void) => { for (const x of [bx + dx, bx + bw - 1 - dx]) for (const y of [by + dy, by + bh - 1 - dy]) put(x, y); };
    if (boss === 'pitboss') { four(8, 6, (x, y) => block(x > cx ? x - 1 : x, y > cy ? y - 1 : y)); wall(cx, by + 5); wall(cx, by + bh - 6); } // things to make him crash into
    else if (boss === 'bigpharma') {
      for (const x of [bx + 7, cx, bx + bw - 8]) for (const y of [by + 6, by + bh - 7]) { wall(x, y); wall(x + 1, y); } // the only cover from his lasers
      block(bx + 13, cy); block(bx + bw - 15, cy);
    } else if (boss === 'speeddealer') {
      four(6, 5, wall); four(12, 9, (x, y) => table(x > cx ? x - 1 : x, y)); table(cx - 1, by + 5); table(cx - 1, by + bh - 6);
    } else if (boss === 'groom') {
      wall(bx + 7, cy); wall(bx + bw - 8, cy); wall(cx, by + 5); wall(cx, by + bh - 6);
      four(4, 4, (x, y) => table(x > cx ? x - 1 : x, y)); four(11, 4, (x, y) => table(x > cx ? x - 1 : x, y));
    } else if (boss === 'deeptissue') {
      // four cold plunge pools
      for (const [x, y] of [[bx + 6, by + 5], [bx + bw - 11, by + 5], [bx + 6, by + bh - 9], [bx + bw - 11, by + bh - 9]]) for (let yy = 0; yy < 4; yy++) for (let xx = 0; xx < 5; xx++) set(x + xx, y + yy, T_COLD);
      wall(cx, by + 5); wall(cx, by + bh - 6);
    } else if (boss === 'anita') {
      four(4, 4, (x, y) => table(x > cx ? x - 1 : x, y)); four(12, 3, wall);
      floor.spots.push({ kind: 'light', x: center(cx), y: center(cy), r: 96, left: 99, vx: 0, vy: 0, boss: true });
    } else if (boss === 'clawdia') { four(7, 5, wall); four(14, 9, wall); }
    else if (boss === 'vanisho') four(8, 6, wall);
    else if (boss === 'bigcasino') { four(8, 6, (x, y) => block(x > cx ? x - 1 : x, y > cy ? y - 1 : y)); four(15, 10, wall); }
    addProp('bossSign', d0 - 1, by + bh, false);
    addProp('bossSign', d0 + BOSS_ROOM.doorWidth, by + bh, false);
  };

  // Elevator up at the top, arrival pad at the bottom.
  if (def.kind !== 'coaster') {
    addProp('elevator', midX, 0, false);
    addProp('arrival', midX, h - 2, false);
  }

  if (def.kind === 'fight') {
    // D3 — up to two bathrooms, one on the west wall and one on the east wall.
    const count = Math.min(def.maxBathrooms, rng.chance(0.75) ? 2 : 1);
    const sides: ('west' | 'east')[] = rng.chance(0.5) ? ['west', 'east'] : ['east', 'west'];
    const cy = Math.floor(h * 0.6) + rng.int(-4, 4);
    for (let i = 0; i < 2; i++) {
      const side = sides[i];
      const wx = side === 'west' ? 0 : w - 1;
      set(wx, cy, T_WRAP);
      wraps.push({ tx: wx, ty: cy, side });
      if (i >= count) continue;
      // room interior is 4 wide x 5 tall, hugging the outer wall
      const x0 = side === 'west' ? 1 : w - 5;
      const y0 = cy - 2;
      for (let y = y0 - 1; y <= y0 + 5; y++) for (let x = x0 - 1; x <= x0 + 4; x++) {
        if (x <= 0 || x >= w - 1) continue;
        set(x, y, x >= x0 && x < x0 + 4 && y >= y0 && y < y0 + 5 ? T_BATH : T_WALL);
      }
      const doorX = side === 'west' ? x0 + 4 : x0 - 1;
      set(doorX, cy, T_BATH);
      bathrooms.push({ side, tx: x0, ty: y0, tw: 4, th: 5 });
      // a machine (a safe place to spin) and a sink inside
      addMachine(i === 0 ? 'gunsmith' : 'sevens', x0 + 1, y0);
      addProp('sink', side === 'west' ? x0 + 3 : x0, y0 + 4);
      addProp('bathSign', doorX, cy - 1, false).y -= 8;
    }

    // The boss room: a big walled room in the far (top) part of the floor with one door on its south side.
    if (def.boss) {
      const { width: bw, height: bh } = BOSS_ROOMS[def.boss];
      const left = rng.chance(0.5);
      const by = rng.int(6, Math.max(6, Math.floor(h * 0.46) - bh));
      const room = left ? midX - 5 - bw - 3 : w - 5 - bw - (midX + 5);
      bossRoom(left ? 3 + rng.int(0, Math.max(0, room)) : midX + 5 + rng.int(0, Math.max(0, room)), by, def.boss);
    }
    const br = floor.bossRoom;
    const nearSpawn = (tx: number, ty: number) => Math.abs(tx - midX) < 5 && (ty > h - 9 || ty < 6);
    const nearRoom = (r: { tx: number; ty: number; tw: number; th: number }, tx: number, ty: number, m: number) => tx >= r.tx - m && tx <= r.tx + r.tw + m - 1 && ty >= r.ty - m && ty <= r.ty + r.th + m - 1;

    // Side rooms: walk in, the door locks, beat its game, take the prize.
    const kinds: SideRoom['kind'][] = ['club21', 'roulette', 'vip', 'hotseat'];
    for (let i = 0; i < def.sideRooms && kinds.length; i++) {
      const gentle = kinds.filter((k) => k === 'club21' || k === 'hotseat'); // what floor 1 can have
      const kind = index === 0 && gentle.length ? kinds.splice(kinds.indexOf(rng.pick(gentle)), 1)[0] : kinds.splice(rng.int(0, kinds.length - 1), 1)[0];
      for (let tries = 0; tries < 400; tries++) {
        const tw = SIDE_SIZE.w, th = SIDE_SIZE.h, tx = rng.int(3, w - 4 - tw), ty = rng.int(4, h - 5 - th);
        let ok = true;
        for (let y = ty - 4; y <= ty + th + 3 && ok; y++) for (let x = tx - 3; x <= tx + tw + 2; x++) {
          if (x < 1 || x >= w - 1 || y < 1 || y >= h - 1) continue;
          if (get(x, y) !== T_FLOOR || nearSpawn(x, y) || (br && nearRoom(br, x, y, 4)) || bathrooms.some((b) => nearRoom(b, x, y, 6))) { ok = false; break; }
        }
        if (!ok) continue;
        for (let y = ty - 1; y <= ty + th; y++) for (let x = tx - 1; x <= tx + tw; x++) set(x, y, x >= tx && x < tx + tw && y >= ty && y < ty + th ? T_SIDE : T_WALL);
        // the door faces the middle of the floor
        const south = ty + th / 2 < h / 2, dy = south ? ty + th : ty - 1, dx = tx + Math.floor(tw / 2);
        const room: SideRoom = { id: floor.sideRooms.length, kind, tx, ty, tw, th, doorX: center(dx) + TILE / 2, doorY: center(dy), gate: [dy * w + dx, dy * w + dx + 1], state: 'idle', sum: 0, stage: 0, busts: 0, fill: 0, wave: 0, spawnT: 0, light: null, t: 0 };
        for (const g of room.gate) tiles[g] = T_SIDE;
        floor.sideRooms.push(room);
        addProp('sideSign', dx - 1, dy, false, { room: room.id });
        /** the same thing in all four corners, this far in */
        const four = (dx: number, dy: number, put: (x: number, y: number) => void) => { for (const x of [tx + dx, tx + tw - 1 - dx]) for (const y of [ty + dy, ty + th - 1 - dy]) put(x, y); };
        if (kind === 'vip') { four(7, 6, (x, y) => block(x > dx ? x - 1 : x, y > ty + th / 2 ? y - 1 : y)); four(12, 4, wall); }
        if (kind === 'vip') addMachine(index >= 2 && rng.chance(0.6) ? 'vault' : nextMachine(), south ? tx + Math.floor(tw / 2) - 1 : tx + 4, ty); // never in the doorway
        else if (kind === 'club21') { four(4, 4, (x, y) => table(x > dx ? x - 1 : x, y)); four(11, 6, (x, y) => table(x > dx ? x - 1 : x, y)); }
        else if (kind === 'hotseat') { four(5, 4, wall); four(11, 7, wall); }
        break;
      }
    }

    const keepClear = (tx: number, ty: number) =>
      nearSpawn(tx, ty) || (!!br && nearRoom(br, tx, ty, 3)) || (!!br && Math.abs(tx - br.doorX / TILE) < 4 && ty > br.ty + br.th && ty < br.ty + br.th + 6) ||
      floor.sideRooms.some((r) => nearRoom(r, tx, ty, 3)) || bathrooms.some((b) => nearRoom(b, tx, ty, 4)) ||
      wraps.some((wr) => Math.abs(ty - wr.ty) < 2 && Math.abs(tx - wr.tx) < 6);

    // Slot machines out on the open floor, spread apart. On floor 1 the first one is right where you walk in.
    const placed: { tx: number; ty: number }[] = [];
    const placeMachine = (kind: MachineKind, gap: number) => {
      for (let tries = 0; tries < 400; tries++) {
        const tx = rng.int(5, w - 8), ty = rng.int(7, h - 9);
        let ok = !keepClear(tx, ty);
        for (let y = ty - 1; y <= ty + 2 && ok; y++) for (let x = tx - 1; x <= tx + 2; x++) if (get(x, y) !== T_FLOOR) { ok = false; break; }
        if (!ok || placed.some((s) => Math.hypot(s.tx - tx, s.ty - ty) < gap - tries / 30)) continue;
        addMachine(kind, tx, ty);
        placed.push({ tx, ty });
        return;
      }
    };
    if (index === 0) { const m = addMachine('sevens', midX + 5, h - 8); m.machine!.free = 1; placed.push({ tx: midX + 5, ty: h - 8 }); } else placeMachine('sevens', 20);
    placeMachine('gunsmith', 20);
    for (let n = 0; n < def.extraMachines; n++) placeMachine(nextMachine(), 18);
    placeMachine(LIVE_GAMES[index % LIVE_GAMES.length], 18); // one live game on every fight floor, a different one each time
    const nearMachine = (x: number, y: number) => props.some((q) => q.kind === 'machine' && Math.abs(q.x / TILE - x) < 3 && Math.abs(q.y / TILE - y) < 3);

    // Inner walls. Each keeps a 2-tile gap from everything else, so they can never seal anything off.
    const section = (px: number, py: number, pw: number, ph: number): boolean => {
      for (let y = py - 2; y < py + ph + 2; y++) for (let x = px - 2; x < px + pw + 2; x++) if (get(x, y) !== T_FLOOR || keepClear(x, y)) return false;
      for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) wall(x, y);
      return true;
    };
    if (theme.layout === 'aisles') {
      // long rows, like shelves
      for (let y = 8; y < h - 8; y += 5) for (let x = 5; x < w - 8;) { const len = rng.int(5, 11); if (rng.chance(0.62)) section(x, y, len, 1); x += len + 4; }
    } else for (let i = 0; i < def.partitions * (theme.layout === 'open' ? 0.45 : 1); i++) for (let tries = 0; tries < 30; tries++) {
      const horiz = rng.chance(0.5), len = rng.int(5, 12), pw = horiz ? len : 1, ph = horiz ? 1 : len;
      if (section(rng.int(4, w - 5 - pw), rng.int(4, h - 5 - ph), pw, ph)) break;
    }

    // Furniture on a coarse grid so there is always a way around it.
    for (let gy = 3; gy < h - 4; gy += 4) for (let gx = 3; gx < w - 4; gx += 4) {
      const tx = gx + rng.int(0, 1), ty = gy + rng.int(0, 1);
      if (keepClear(tx, ty) || nearMachine(tx, ty) || get(tx, ty) !== T_FLOOR || get(tx + 1, ty) !== T_FLOOR) continue;
      const roll = rng.next();
      if (roll < theme.tableChance) table(tx, ty);
      else if (roll < theme.tableChance + theme.decorChance) addProp('decor', tx, ty, true, { look: rng.pick(theme.decor) });
      else if (theme.gimmick === 'gift' && roll < theme.tableChance + theme.decorChance + 0.24) addProp(rng.chance(0.22) ? 'globe' : 'breakable', tx, ty, true, { hp: 1, look: rng.pick(['mugs', 'shirts', 'vase']) });
      else if (theme.gimmick === 'gold' && roll < theme.tableChance + theme.decorChance + 0.09) addProp('gold', tx, ty, true, { hp: 5 });
    }
    // What makes this floor different
    const roomy = (w * h) / 8100, lots = (n: number) => Math.round(n * roomy); // more of everything on a bigger floor
    const open = (r: number): { x: number; y: number } | null => {
      for (let i = 0; i < 200; i++) {
        const tx = rng.int(5, w - 6), ty = rng.int(6, h - 9);
        let ok = !keepClear(tx, ty) && !nearMachine(tx, ty);
        for (let y = ty - r; y <= ty + r && ok; y++) for (let x = tx - r; x <= tx + r; x++) if (get(x, y) !== T_FLOOR) { ok = false; break; }
        if (ok && !floor.spots.some((s) => !s.boss && Math.hypot(s.x - center(tx), s.y - center(ty)) < 300)) return { x: center(tx), y: center(ty) };
      }
      return null;
    };
    if (theme.gimmick === 'tubs') {
      for (let i = 0; i < lots(9); i++) { const s = open(1); if (s) floor.spots.push({ kind: 'tub', ...s, r: 74, left: 45, vx: 0, vy: 0 }); }
      for (let i = 0; i < lots(14); i++) { const s = open(1); if (s) floor.spots.push({ kind: 'vent', ...s, r: 66, left: rng.range(2, 7), vx: 0, vy: 0 }); }
    } else if (theme.gimmick === 'lights') {
      for (let i = 0; i < lots(10); i++) { const s = open(1); if (s) { const a = rng.range(0, 6.28); floor.spots.push({ kind: 'light', ...s, r: 96, left: 0, vx: Math.cos(a) * 34, vy: Math.sin(a) * 34 }); } }
    } else if (theme.gimmick === 'samples') {
      for (let i = 0; i < lots(6); i++) { const s = open(1); if (s) addProp('samples', Math.floor(s.x / TILE), Math.floor(s.y / TILE)); }
    } else if (theme.gimmick === 'hats') {
      for (let i = 0; i < lots(4); i++) {
        const a = open(1), b = open(1);
        if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 700) continue;
        const ha = addProp('hat', Math.floor(a.x / TILE), Math.floor(a.y / TILE), false), hb = addProp('hat', Math.floor(b.x / TILE), Math.floor(b.y / TILE), false);
        ha.link = hb.id; hb.link = ha.id;
      }
    }
  } else if (def.kind === 'penthouse') {
    // The boss room fills the top (the elevator is behind him); one last chance to spin below it.
    const { width: bw, height: bh } = BOSS_ROOMS.bigcasino;
    bossRoom(midX - Math.floor(bw / 2), 1, 'bigcasino');
    // a long gallery: machines down both sides, his statues down the middle
    const y0 = bh + 6;
    (['sevens', 'gunsmith', 'plinko', 'wheel', 'vault', 'bells', 'buffet', 'sevens'] as MachineKind[]).forEach((k, i) => addMachine(k, i % 2 ? w - 9 : 7, y0 + 1 + Math.floor(i / 2) * 6));
    addCashier(midX - 13, y0 + 11);
    addWide('buffetTable', midX + 11, y0 + 11);
    for (const x of [midX - 6, midX + 6]) for (let y = y0; y < h - 5; y += 5) addProp('decor', x, y, true, { look: 'goldstatue' });
    for (const x of [midX - 17, midX + 17]) for (let y = y0 + 2; y < h - 5; y += 6) { wall(x, y); wall(x, y + 1); }
  } else if (def.kind === 'rest') {
    // buffet, cashier, blackjack, machines, and the way in to the rollercoaster
    addCashier(5, 4);
    addMachine('sevens', w - 8, 4); addMachine('gunsmith', w - 14, 4);
    addMachine('plinko', 4, 13); addMachine(rng.pick(['buffet', 'vault'] as MachineKind[]), 4, 19); addMachine('wheel', w - 20, 4);
    addMachine('rats', 13, 4); addMachine('getaway', 18, 4); addMachine('dumpster', w - 8, 10); // the mini games (D5)
    addWide('buffetTable', midX - 7, 11); addWide('buffetTable', midX + 6, 11).used = true;
    addWide('blackjack', midX - 1, 19);
    addProp('coaster', w - 7, 17); set(w - 6, 17, T_SOLID); set(w - 8, 17, T_SOLID);
    for (const [x, y] of [[13, 24], [w - 14, 24], [14, 9], [w - 15, 11], [4, 26], [w - 5, 26], [midX - 8, 26], [midX + 8, 26]]) addProp('decor', x, y, true, { look: 'plant' });
    for (const [x, y] of [[midX - 13, 14], [midX + 12, 14], [midX - 12, 21], [midX + 11, 21]]) table(x, y);
  } else if (def.kind === 'club') {
    // everything, in one room, and it is yours
    addCashier(5, 4);
    MACHINE_IDS.forEach((k, i) => (i < 4 ? addMachine(k, w - 23 + i * 5, 4) : addMachine(k, 5 + (i - 4) * 6, 23)));
    addWide('blackjack', 13, 13); addWide('blackjack', w - 15, 13);
    addWide('buffetTable', midX - 1, 15);
    for (const [x, y] of [[midX - 8, 9], [midX + 8, 9], [midX - 8, 20], [midX + 8, 20], [5, 14], [w - 6, 14]]) addProp('decor', x, y, true, { look: 'goldstatue' });
    for (const [x, y] of [[11, 18], [w - 13, 18], [w - 10, 24], [w - 16, 26]]) table(x, y);
    addProp('clubSign', midX, 0, false).x -= TILE * 6;
  } else {
    // the rollercoaster: open desert either side of the track
    floor.spawn = { x: 3 * TILE, y: railY(3 * TILE) };
    for (let x = 6; x < w - 4; x += 3) for (const y of [rng.int(2, 5), rng.int(h - 6, h - 3)]) if (rng.chance(0.4) && Math.abs(y * TILE - railY(x * TILE)) > 200) addProp('decor', x, y, false, { look: rng.pick(['cactus', 'cactus', 'goldstatue']) });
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
