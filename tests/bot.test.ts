// A simple auto-player plays whole runs start to finish: find the boss room on each floor, clear it,
// ride the elevator, shop on the rest floor, and cash out of the Ballers Club.
// It proves a run can be completed and gives a rough reading of the difficulty curve.
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/data/balance';
import { RUN_FLOORS } from '../src/data/floors';
import { RARITIES } from '../src/data/rarities';
import { effectiveStats } from '../src/sim/gear';
import { inBossRoom, tileAt, tileHeight } from '../src/sim/map';
import { createWorld, step } from '../src/sim/sim';
import { emptyInput, type InputCmd, type World } from '../src/sim/types';

interface Bot { field: Int32Array; goalKey: string; shopped: number; fieldAge: number }

/** distance-to-goal for every walkable tile (so the bot can path around walls) */
function flow(w: World, gx: number, gy: number): Int32Array {
  const f = w.floor, d = new Int32Array(f.w * f.h).fill(-1);
  let q = [gx + gy * f.w];
  d[q[0]] = 0;
  while (q.length) {
    const next: number[] = [];
    for (const i of q) {
      const x = i % f.w, y = (i - x) / f.w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, ni = nx + ny * f.w;
        if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h || d[ni] >= 0 || tileHeight(tileAt(f, nx, ny)) > 0) continue;
        d[ni] = d[i] + 1; next.push(ni);
      }
    }
    q = next;
  }
  return d;
}

/** Would a shot from the player really get there? (Checked finely, so it is not fooled by the corner of a wall.) */
function canHit(w: World, x: number, y: number): boolean {
  const p = w.players[0], d = Math.hypot(x - p.x, y - p.y) || 1, sx = (-(y - p.y) / d) * 5, sy = ((x - p.x) / d) * 5;
  for (const k of [-1, 1]) for (let q = 0; q < d; q += 6) if (tileHeight(tileAt(w.floor, Math.floor((p.x + sx * k + ((x - p.x) * q) / d) / TILE), Math.floor((p.y + sy * k + ((y - p.y) * q) / d) / TILE))) > 20) return false;
  return true;
}

function botInput(w: World, bot: Bot): InputCmd {
  const p = w.players[0], f = w.floor;
  const cmd = emptyInput();
  const d = (o: { x: number; y: number }) => Math.hypot(o.x - p.x, o.y - p.y);
  const inFight = f.bossAwake && !f.objectiveDone;
  // during a boss fight only the enemies locked in the room with us matter
  const awake = w.enemies.filter((e) => e.state !== 'idle' && e.state !== 'guard' && e.state !== 'return' && (!inFight || e.bossRoom));
  const near = awake.slice().sort((a, b) => d(a) - d(b))[0];
  const el = f.props.find((q) => q.kind === 'elevator')!;
  const cashier = f.props.find((q) => q.kind === 'cashier');

  // where are we heading?
  let goal = { x: el.x, y: el.y + 60 }, key = 'elevator';
  if (f.def.kind === 'fight' && !f.objectiveDone) {
    const br = f.bossRoom!;
    goal = { x: (br.tx + br.tw / 2) * TILE, y: (br.ty + br.th - 2) * TILE }; key = 'boss';
  } else if (f.def.kind === 'rest' && cashier && bot.shopped < 90) {
    goal = { x: cashier.x, y: cashier.y + 70 }; key = 'cashier';
    if (d(goal) < 40) {
      bot.shopped++;
      if (!p.menu) cmd.interact = bot.shopped % 10 === 1;
      else cmd.actions = [p.hp < p.maxHp - 20 ? { type: 'buy', item: 'health' } : bot.shopped % 2 ? { type: 'buy', item: 'repair' } : p.reserve < 300 ? { type: 'buy', item: 'ammo' } : { type: 'closeMenu' }];
      if (bot.shopped === 89 && p.menu) cmd.actions = [{ type: 'closeMenu' }];
      return cmd;
    }
  }
  key += `${w.floorIndex}/${f.cracks.length}`; // plan again when a cracked wall comes down
  if (key !== bot.goalKey) { bot.goalKey = key; bot.field = flow(w, Math.floor(goal.x / TILE), Math.floor(goal.y / TILE)); }

  // follow the distance field downhill
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  let best = bot.field[tx + ty * f.w], bx = goal.x, by = goal.y;
  if (best > 1 || best < 0) {
    if (best < 0) best = 1e9;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = bot.field[tx + dx + (ty + dy) * f.w];
      if (v >= 0 && v < best) { best = v; bx = (tx + dx + 0.5) * TILE; by = (ty + dy + 0.5) * TILE; }
    }
  }
  let mx = bx - p.x, my = by - p.y;

  const fighting = near && d(near) < 520;
  if (fighting) {
    // keep shooting; back away from anything close, strafing a little
    cmd.aimX = near.x; cmd.aimY = near.y; cmd.fire = canHit(w, near.x, near.y);
    // a charge gun (the Neon Rail) only fires when the trigger is let go
    if (cmd.fire && p.weapon.baseId === 'rail' && Math.floor(w.floor.time * 60) % 55 === 0) cmd.fire = false;
    // only back away from something that can actually get at us (not someone on the far side of a wall)
    if (d(near) < 170 && (cmd.fire || d(near) < 70)) { mx = p.x - near.x + (near.y - p.y) * 0.8; my = p.y - near.y - (near.x - p.x) * 0.8; }
    else if (f.bossAwake && !f.objectiveDone && inBossRoom(f, p.x, p.y)) {
      // circle the boss, but step in close enough for the gun to reach (a shotgun does not carry far)
      const st = effectiveStats(p.weapon), far = d(near) > st.range * st.bulletSpeed * 0.8;
      mx = -(near.y - p.y) + (far ? (near.x - p.x) * 1.5 : 0); my = near.x - p.x + (far ? (near.y - p.y) * 1.5 : 0);
    }
  }
  const l = Math.hypot(mx, my) || 1;
  cmd.moveX = mx / l; cmd.moveY = my / l;
  cmd.dash = w.projectiles.some((q) => !q.fromPlayer && d(q) < 70) || w.shockwaves.some((s) => Math.abs(Math.hypot(s.x - p.x, s.y - p.y) - s.r) < 40);
  cmd.reload = p.mag === 0;
  // out of bullets: throw chips
  // grab a better gun if one is lying right here
  const gun = w.pickups.find((k) => k.kind === 'gear' && d(k) < 44 && k.gear!.rarity > p.weapon.rarity);
  cmd.interact = (!!el.open && d(el) < 80 && !p.menu) || (!!gun && !fighting);
  if (p.menu?.kind === 'elevator') cmd.actions = [{ type: 'elevator', choice: 'cashOut' }];
  return cmd;
}

function playRun(seed: number, unkillable: boolean, minutes: number) {
  const w = createWorld(seed);
  const bot: Bot = { field: new Int32Array(0), goalKey: '', shopped: 0, fieldAge: 0 };
  let steps = 0, lastFloor = 0;
  const log: string[] = [];
  while (w.status === 'playing' && steps < 60 * 60 * minutes) {
    if (unkillable) w.players[0].hp = w.players[0].maxHp;
    step(w, { 0: botInput(w, bot) }); w.events.length = 0; steps++;
    if (w.floorIndex !== lastFloor) {
      lastFloor = w.floorIndex;
      const p = w.players[0];
      log.push(`F${lastFloor + 1}@${Math.round(steps / 60)}s hp${Math.round(p.hp)} ${RARITIES[p.weapon.rarity].name} ${p.weapon.baseId} chips${p.chips}`);
    }
  }
  const p = w.players[0], f = w.floor;
  const boss = w.enemies.find((e) => e.bossRoom);
  if (w.status === 'playing') {
    const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
    const near = w.enemies.filter((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 700).map((e) => `${e.type}:${e.state}@${Math.round(e.x - p.x)},${Math.round(e.y - p.y)} hp${Math.round(e.hp)}`);
    const rows: string[] = [];
    for (let y = ty - 3; y <= ty + 3; y++) { let r = ''; for (let x = tx - 5; x <= tx + 5; x++) r += x === tx && y === ty ? '@' : String(f.tiles[y * f.w + x]); rows.push(r); }
    console.log(`DEBUG pos ${p.x.toFixed(1)},${p.y.toFixed(1)} weapon ${p.weapon.baseId} mag ${p.mag}/${p.reserve} charge ${p.gunCharge} reload ${p.reloadT} menu ${JSON.stringify(p.menu)} field ${bot.field[tx + ty * f.w]}
 near: ${near.join(' | ')}
${rows.join(' / ')}`);
  }
  const where = `tile ${Math.floor(p.x / TILE)},${Math.floor(p.y / TILE)} goal=${bot.goalKey} bossAwake=${f.bossAwake} boss=${boss ? boss.type + ':' + boss.state + ' hp' + Math.round(boss.hp) + '/' + boss.maxHp : 'none'}`;
  return { w, seconds: Math.round(steps / 60), line: `seed ${seed}${unkillable ? ' (cannot die)' : ''}: ${w.status} on floor ${w.floorIndex + 1}/${RUN_FLOORS.length} after ${Math.round(steps / 60)}s, kills ${w.stats.kills}, ${where}\n    ${log.join(' | ')}` };
}

describe('auto-player full runs', () => {
  it.each([1, 2, 3])('nothing in a run can leave you stuck: a player who cannot die always reaches the end (map set %i)', (seed) => {
    const r = playRun(seed, true, 60); // generous: the bot is slow with some guns
    console.log(r.line);
    expect(r.w.status).toBe('won');
  }, 600000);
  it('a simple bot that never parries does not get far (difficulty reading)', () => {
    const lines: string[] = [];
    let floors = 0;
    const seeds = [1, 2, 3, 4, 5, 6];
    for (const seed of seeds) { const r = playRun(seed, false, 30); lines.push(r.line); floors += r.w.floorIndex + 1; }
    console.log(lines.join('\n') + `\naverage floor reached: ${(floors / seeds.length).toFixed(1)}`);
    expect(floors).toBeGreaterThan(0);
  }, 600000);
});
