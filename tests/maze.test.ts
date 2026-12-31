// The maze every fight floor is built as: always fair, never a slog, and worth poking around in.
import { describe, expect, it } from 'vitest';
import { MAZE, PLAYER, TILE } from '../src/data/balance';
import { RUN_FLOORS } from '../src/data/floors';
import { explodeAt } from '../src/sim/core';
import { spawnEnemy } from '../src/sim/enemies';
import { inVault, tileAt, tileHeight, walkField } from '../src/sim/map';
import { openLine, walkRoute } from '../src/sim/path';
import { createWorld, enterFloor, step, STEP } from '../src/sim/sim';
import { emptyInput, T_CRACK, T_FLOOR, type Floor, type InputCmd, type World } from '../src/sim/types';

const FIGHTS = RUN_FLOORS.map((d, i) => ({ d, i })).filter((q) => q.d.kind === 'fight').map((q) => q.i);
const tile = (o: { x: number; y: number }) => [Math.floor(o.x / TILE), Math.floor(o.y / TILE)] as const;
const stepsFrom = (f: Floor, o: { x: number; y: number }) => { const d = walkField(f, ...tile(o)); return (q: { x: number; y: number }) => { const [x, y] = tile(q); return d[y * f.w + x]; }; };
function run(w: World, seconds: number, input: () => Partial<InputCmd> = () => ({})) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) step(w, { 0: { ...emptyInput(), ...input() } });
}
function floorOf(seed: number, fi: number): World { const w = createWorld(seed); if (fi) enterFloor(w, fi); return w; }
/** Stand the player squarely in front of a cracked wall, aiming at it. */
function facing(seed: number) {
  const w = floorOf(seed, 0), c = w.floor.cracks[0], p = w.players[0];
  w.enemies = []; w.pickups = [];
  const side = [1, -1].find((s) => { const [x, y] = c.vertical ? [c.x + s * TILE * 2, c.y] : [c.x, c.y + s * TILE * 2]; return tileAt(w.floor, ...tile({ x, y })) === T_FLOOR; })!;
  p.x = c.x + (c.vertical ? side * TILE * 1.6 : 0); p.y = c.y + (c.vertical ? 0 : side * TILE * 1.6);
  return { w, c, p, aim: { aimX: c.x, aimY: c.y }, dir: c.vertical ? { moveX: -side } : { moveY: -side } };
}

describe('the maze', () => {
  it.each(FIGHTS)('floor index %i: everything can be reached, and no walk is a slog', (fi) => {
    let wander = 0;
    const seeds = 25;
    for (let seed = 1; seed <= seeds; seed++) {
      const w = floorOf(seed * 31, fi), f = w.floor, br = f.bossRoom!, el = f.props.find((q) => q.kind === 'elevator')!;
      const door = { x: br.doorX, y: br.doorY }, lift = { x: el.x, y: el.y + TILE }, to = stepsFrom(f, door);
      const straight = (a: { x: number; y: number }) => (Math.abs(a.x - door.x) + Math.abs(a.y - door.y)) / TILE;
      expect(to(f.spawn)).toBeGreaterThan(0);
      expect(to(lift)).toBeGreaterThan(0);
      wander += to(f.spawn) / straight(f.spawn) / seeds;
      expect(to(lift)).toBeLessThan(straight(lift) * 2.6 + 10);
      for (const e of w.enemies) expect(to(e)).toBeGreaterThanOrEqual(0);
      for (const q of f.props) if (q.kind === 'slot') expect(to({ x: q.x, y: q.y + TILE })).toBeGreaterThan(0);
      expect(f.props.filter((q) => q.kind === 'slot').length).toBe(f.bathrooms.length + f.def.gearSlots!);
      // no patch of floor is walled off, apart from the vault
      const d = walkField(f, ...tile(door));
      for (let i = 0; i < d.length; i++) if (f.tiles[i] === T_FLOOR && d[i] < 0) expect(inVault(f, ((i % f.w) + 0.5) * TILE, (Math.floor(i / f.w) + 0.5) * TILE)).toBe(true);
      for (const s of f.stashes) expect(to(s) < 0).toBe(s.vault);
    }
    expect(wander).toBeGreaterThan(1.2); // it does wind about...
    expect(wander).toBeLessThan(2); // ...but not too much
  }, 120000);
  it('is a different maze every time, and the same one for the same seed', () => {
    const a = floorOf(5, 0).floor.tiles, b = floorOf(5, 0).floor.tiles, c = floorOf(6, 0).floor.tiles;
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
  it('has rooms to fight in, and most packs are in them', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const w = floorOf(seed, 8), f = w.floor;
      expect(f.rooms.length).toBeGreaterThanOrEqual(6);
      const packs = w.enemies.filter((e) => !e.bossRoom && e.type !== 'security');
      const inRoom = packs.filter((e) => { const [x, y] = tile(e); return f.rooms.some((r) => x >= r.tx && x < r.tx + r.tw && y >= r.ty && y < r.ty + r.th); });
      expect(inRoom.length / packs.length).toBeGreaterThan(0.35);
      expect(packs.length).toBeGreaterThan(60);
    }
  });
});

describe('cracked walls and loot', () => {
  it('three shots bring a cracked wall down for good and open the way', () => {
    const { w, c, p, aim } = facing(3);
    expect(tileAt(w.floor, ...tile(c))).toBe(T_CRACK);
    const n = w.floor.cracks.length;
    let broken = 0;
    for (let i = 0; i < 60 * 3; i++) { step(w, { 0: { ...emptyInput(), ...aim, fire: true } }); broken += w.events.filter((e) => e.type === 'crackBroken').length; w.events.length = 0; if (broken) break; }
    expect(broken).toBe(1);
    expect(p.shots).toBeGreaterThanOrEqual(MAZE.crackHits);
    expect(p.shots).toBeLessThan(MAZE.crackHits + 4);
    expect(w.floor.cracks.length).toBe(n - 1);
    for (const i of c.tiles) expect(w.floor.tiles[i]).toBe(T_FLOOR);
  });
  it('a dash or an explosion smashes it at once; walking into it does nothing', () => {
    const a = facing(4);
    run(a.w, 1, () => ({ ...a.dir, ...a.aim }));
    expect(a.w.floor.cracks).toContain(a.c);
    run(a.w, STEP, () => ({ ...a.dir, ...a.aim, dash: true }));
    run(a.w, 0.3, () => ({ ...a.dir, ...a.aim }));
    expect(a.w.floor.cracks).not.toContain(a.c);
    const b = facing(4);
    explodeAt(b.w, b.p.x, b.p.y, 90, 1, b.p);
    expect(b.w.floor.cracks).not.toContain(b.c);
  });
  it('enemy shots do not break walls', () => {
    const { w, c, p } = facing(5);
    for (let i = 0; i < 10; i++) w.projectiles.push({ id: 9000 + i, fromPlayer: false, ownerId: -1, kind: 'coin', look: 'coin', x: p.x, y: p.y, vx: (c.x - p.x) * 4, vy: (c.y - p.y) * 4, z: 12, radius: 5, life: 2, damage: 0, pierce: 0, bounces: 0, chipValue: 0, chipIdx: 0, charged: false, homing: 0, explode: 0, knockback: 0, effect: '', unblockable: true, parried: false, hit: [], dead: false });
    run(w, 1);
    expect(w.floor.cracks).toContain(c);
  });
  it('the vault is sealed until you smash your way in, and holds a gun and chips', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const w = floorOf(seed, 0), f = w.floor, s = f.stashes.find((q) => q.vault);
      if (!s) continue;
      expect(stepsFrom(f, f.spawn)(s)).toBe(-1);
      const inside = w.pickups.filter((k) => inVault(f, k.x, k.y));
      expect(inside.some((k) => k.kind === 'gear')).toBe(true);
      expect(inside.some((k) => k.kind === 'chips')).toBe(true);
      expect(w.enemies.some((e) => inVault(f, e.x, e.y))).toBe(false);
      for (const c of f.cracks.slice()) explodeAt(w, c.x, c.y, 10, 1, w.players[0]);
      expect(f.cracks.length).toBe(0);
      expect(stepsFrom(f, f.spawn)(s)).toBeGreaterThan(0);
    }
  });
  it('loot in the dead ends waits for you: it never disappears', () => {
    const w = floorOf(8, 0);
    w.enemies = [];
    const n = w.pickups.length;
    expect(n).toBeGreaterThan(5);
    run(w, 60);
    expect(w.pickups.length).toBe(n);
  }, 60000);
});

describe('finding the way round it', () => {
  it('the trail leads all the way to the boss room without touching a wall', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const f = floorOf(seed, 0).floor, br = f.bossRoom!, field = walkField(f, ...tile({ x: br.doorX, y: br.doorY }));
      const r = walkRoute(f, field, f.spawn.x, f.spawn.y, 1000), end = r[r.length - 1];
      expect(Math.hypot(end.x - br.doorX, end.y - br.doorY)).toBeLessThan(TILE);
      for (let i = 1; i < r.length; i++) for (let k = 0; k <= 40; k++) expect(tileHeight(tileAt(f, ...tile({ x: r[i - 1].x + ((r[i].x - r[i - 1].x) * k) / 40, y: r[i - 1].y + ((r[i].y - r[i - 1].y) * k) / 40 })))).toBe(0);
    }
  });
  it('enemies do not notice you through a wall, but do hunt you round corners once they have', () => {
    let tried = 0;
    for (let seed = 1; seed <= 40 && tried < 5; seed++) {
      const w = floorOf(seed, 0), f = w.floor, p = w.players[0], a = f.rooms[0];
      w.enemies = [];
      const e = spawnEnemy(w, 'drunk', (a.tx + a.tw / 2) * TILE, (a.ty + a.th / 2) * TILE, 1);
      if (tileHeight(tileAt(f, ...tile(e))) > 0) continue;
      // a spot nearby with a wall in between and a real walk round
      const to = stepsFrom(f, e);
      let spot: { x: number; y: number } | undefined;
      for (let i = 0; i < f.tiles.length && !spot; i++) {
        const q = { x: ((i % f.w) + 0.5) * TILE, y: (Math.floor(i / f.w) + 0.5) * TILE }, d = Math.hypot(q.x - e.x, q.y - e.y);
        if (f.tiles[i] === T_FLOOR && d > 250 && d < 400 && to(q) > 16 && to(q) < 50 && !openLine(f, e.x, e.y, q.x, q.y)) spot = q;
      }
      if (!spot) continue;
      tried++;
      p.x = spot.x; p.y = spot.y; p.maxHp = p.hp = 1e6;
      // (it mills about a little, so only the first moments are certain)
      run(w, 0.5);
      expect(e.state).toBe('idle');
      e.angry = true;
      run(w, 45);
      expect(p.hp).toBeLessThan(1e6);
    }
    expect(tried).toBe(5);
  }, 60000);
  it('a guard who gave up the chase walks back to his post, maze or not', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const w = floorOf(seed, 0), f = w.floor, e = w.enemies.find((q) => q.type === 'security')!, p = w.players[0];
      w.enemies = [e];
      const spot = f.rooms.map((r) => ({ x: (r.tx + 1.5) * TILE, y: (r.ty + 1.5) * TILE })).sort((a, b) => Math.hypot(a.x - e.homeX, a.y - e.homeY) - Math.hypot(b.x - e.homeX, b.y - e.homeY))[1];
      e.x = spot.x; e.y = spot.y; e.state = 'return';
      p.x = f.spawn.x; p.y = f.spawn.y; p.dead = false;
      run(w, 40);
      expect(Math.hypot(e.x - e.homeX, e.y - e.homeY)).toBeLessThan(PLAYER.radius);
    }
  }, 60000);
});
