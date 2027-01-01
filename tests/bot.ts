// An auto-player that plays whole runs the way a person would: fights, spins the machines, picks prizes,
// uses the bosses' tricks, rides the coaster. `skill` 0 = first evening with the game, 1 = knows it cold.
// Used by the tests (nothing can leave you stuck) and to tune difficulty and run length.
import { TILE } from '../src/data/balance';
import { ENEMIES } from '../src/data/enemies';
import { MACHINES } from '../src/data/machines';
import { lightRadius } from '../src/data/rooms';
import { damageMult, charmCount } from '../src/sim/charms';
import { gunPower } from '../src/sim/gear';
import { driveMult } from '../src/sim/liveGames';
import { machinePrice } from '../src/sim/machines';
import { center, sideRoomAt, tileAt, tileHeight } from '../src/sim/map';
import { clearLine } from '../src/sim/path';
import { canMake, patchColor } from '../src/sim/rooms';
import { shielded } from '../src/sim/foes';
import { createWorld, enterFloor, step } from '../src/sim/sim';
import { Rng } from '../src/sim/rng';
import { emptyInput, T_COLD, type Enemy, type InputCmd, type World } from '../src/sim/types';

export interface BotOpts { skill: number; unkillable?: boolean; minutes?: number; classId?: string; until?: number; clearAll?: number; noSpins?: boolean; /** most spins on any one machine */ spins?: number; startFloor?: number; theme?: string; /** knows where he is going: fewer fights, skips the spins */ fast?: boolean }

function flow(w: World, gx: number, gy: number): Int32Array {
  const f = w.floor, d = new Int32Array(f.w * f.h).fill(-1);
  let q: number[] = [];
  for (const h of f.props) if (h.kind === 'hat') d[Math.floor(h.x / TILE) + Math.floor(h.y / TILE) * f.w] = -2; // walking into a hat takes you somewhere else
  // seed from every open tile around the goal (the goal itself may be a solid machine)
  for (let r = 0; r < 4 && !q.length; r++) for (let y = gy - r; y <= gy + r; y++) for (let x = gx - r; x <= gx + r; x++) if (x >= 0 && y >= 0 && x < f.w && y < f.h && tileHeight(tileAt(f, x, y)) === 0) { const i = x + y * f.w; if (d[i] < 0) { d[i] = 0; q.push(i); } }
  while (q.length) {
    const next: number[] = [];
    for (const i of q) {
      const x = i % f.w, y = (i - x) / f.w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, ni = nx + ny * f.w;
        if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h || d[ni] !== -1 || tileHeight(tileAt(f, nx, ny)) > 0) continue;
        d[ni] = d[i] + 1; next.push(ni);
      }
    }
    q = next;
  }
  return d;
}

export class Bot {
  private field: Int32Array = new Int32Array(0); private key = ''; private wait = 0; private visits = new Map<number, number>(); private rng: Rng; private noise = 0; private noiseT = 0;
  private seenThreat = new Map<number, boolean>(); private side = 1; private stuck = 0; private lx = 0; private ly = 0; private jig = 0; private dith = 0; private dx = 0; private dy = 0; private skipRooms = new Set<number>(); private dodge = { x: 0, y: 0, t: 0 }; private packs = 0; private giveUp = 0;
  constructor(seed: number, private o: BotOpts) { this.rng = new Rng(seed * 77 + 5); }

  input(w: World): InputCmd {
    const p = w.players[0], f = w.floor, cmd = emptyInput(), s = this.o.skill, rng = this.rng;
    const d = (q: { x: number; y: number }) => Math.hypot(q.x - p.x, q.y - p.y);
    if (p.dead) return cmd;
    // --- prizes: any of the three is as good as the others; guns only if they beat what we hold
    if (p.picks.length) {
      if (this.wait-- > 0) return cmd;
      this.wait = Math.round((2.2 - s) * 60);
      const opts = p.picks[0].options;
      let i = rng.int(0, opts.length - 1);
      if (opts.every((q) => q.kind === 'gun')) { i = opts.reduce((b, q, k) => (q.kind === 'gun' && opts[b].kind === 'gun' && gunPower(q.gear) > gunPower((opts[b] as { gear: typeof q.gear }).gear) ? k : b), 0); const g = opts[i]; if (g.kind === 'gun' && gunPower(g.gear) < gunPower(p.weapon) * 1.02 && p.stash) i = 3; }
      cmd.actions = [{ type: 'pick', index: i }];
      return cmd;
    }
    if (p.menu) return this.menu(w, cmd);
    if (f.coaster) {
      const t = w.enemies.filter((e) => e.x > p.x - 40 && d(e) < 640 && (e.count !== 4 || rng.next() > 0.5 + s)).sort((a, b) => d(a) - d(b))[0];
      if (t) { cmd.aimX = t.x + 20; cmd.aimY = t.y; cmd.fire = true; }
      cmd.dash = f.coaster.bars.some((b) => !b.hit && b.at - f.coaster!.dist < 60) && rng.next() < 0.1 + s;
      return cmd;
    }

    // --- who are we fighting?
    const fight = f.bossAwake && !f.objectiveDone, room = sideRoomAt(f, p.x, p.y);
    const foes = p.inSafeRoom ? [] : w.enemies.filter((e) => e.state !== 'idle' && e.state !== 'guard' && e.state !== 'return' && (!fight || e.bossRoom || e.type === 'bandit') && (e.room < 0 || e.room === room?.id));
    let tgt = foes.filter((e) => e.state !== 'swim' && e.state !== 'under').sort((a, b) => this.rank(w, a, d(a)) - this.rank(w, b, d(b)))[0] as Enemy | undefined;
    const boss = foes.find((e) => ENEMIES[e.type].boss);
    const engaged = !!tgt && d(tgt) < (fight ? 1600 : 560) && (fight || clearLine(f, p.x, p.y, tgt.x, tgt.y) || d(tgt) < 60);
    if (!engaged) tgt = undefined;

    // --- where to go
    let goal = this.goal(w);
    let mx = 0, my = 0;
    const press = !p.inSafeRoom && foes.some((e) => d(e) < 420 && e.type !== 'rep');
    const step1 = this.follow(w, goal.x, goal.y, goal.key);
    mx = step1.x; my = step1.y;
    if (tgt) {
      const dd = d(tgt), want = p.weapon.baseId === 'shotgun' || p.weapon.baseId === 'bubbly' ? 120 : 230;
      const ux = (tgt.x - p.x) / (dd || 1), uy = (tgt.y - p.y) / (dd || 1);
      if (rng.next() < 0.006) this.side = -this.side;
      const seesT = clearLine(f, p.x, p.y, tgt.x, tgt.y);
      if (!seesT && dd > 60) { const v = this.follow(w, tgt.x, tgt.y, 'foe' + tgt.id + ':' + Math.floor(tgt.x / 96) + ',' + Math.floor(tgt.y / 96)); mx = v.x; my = v.y; }
      else { const pull = dd > want + 50 ? 1 : dd < want - 40 ? -1 : 0; mx = ux * pull - uy * this.side * 0.9; my = uy * pull + ux * this.side * 0.9; }
      cmd.fire = (seesT && dd < 620) || dd < 90;
      if (tgt.card && this.rank(w, tgt, dd) > 2500) cmd.fire = false;
      if (room?.light && room.state === 'active' && d(room.light) > 60) { const v = this.follow(w, room.light.x, room.light.y, goal.key); mx = v.x; my = v.y; }
    }
    // --- boss tricks (a new player works them out about half the time)
    if (boss && fight) {
      const knows = s > 0.15;
      if (boss.type === 'clawdia' && boss.open <= 0 && boss.cd2 <= 0 && knows) cmd.throwHeld = p.throwCd <= 0 && p.chargeT < 0.05;
      if (boss.type === 'bigcasino' && boss.phase === 3 && boss.open <= 0 && knows) cmd.throwHeld = p.throwCd <= 0 && p.chargeT < 0.05;
      if (boss.type === 'anita' && boss.open <= 0 && knows) { const l = f.spots.find((q) => q.boss)!; if (d(l) > 40) { const v = this.follow(w, l.x, l.y, 'light' + Math.floor(l.x / 60) + Math.floor(l.y / 60)); mx = v.x; my = v.y; } }
      if (boss.type === 'deeptissue' && boss.open <= 0 && knows) {
        const pool = this.pool(w);
        if (pool) { const bx = pool.x - boss.x, by = pool.y - boss.y, bl = Math.hypot(bx, by) || 1, gx = pool.x + (bx / bl) * 150, gy = pool.y + (by / bl) * 150; if (d({ x: gx, y: gy }) > 40) { mx = gx - p.x; my = gy - p.y; } }
      }
      // circles that are good to stand in, the sauna, and the safe (stay close to him, then get out from under it)
      if (knows && (boss.state === 'bouquet' || (boss.state === 'ante' && s > 0.5)) && d({ x: boss.homeX, y: boss.homeY }) > 24) { const v = this.follow(w, boss.homeX, boss.homeY, 'mark' + Math.floor(boss.homeX)); mx = v.x; my = v.y; }
      if (knows && boss.state === 'sauna') { const pool = this.pool(w); if (pool) { if (d(pool) < 12) mx = my = 0; else { const v = this.follow(w, pool.x, pool.y, 'cold' + pool.x + ',' + pool.y); mx = v.x; my = v.y; } } }
      if (knows && boss.state === 'safe' && d(boss) > 75) { mx = boss.x - p.x; my = boss.y - p.y; }
      if (boss.type === 'pitboss' && boss.state === 'counter' && rng.next() < 0.5 + s / 2) cmd.fire = false;
      if (boss.type === 'vanisho' && boss.state === 'guess') { if (s < 0.3 && boss.seed > 0.4) { const o = w.enemies.find((e) => e.type === 'decoy'); if (o) tgt = o; } else tgt = boss; }
    }
    const r = f.roulette;
    if (r && p.x > r.tx * TILE && p.x < (r.tx + r.tw) * TILE && r.t < 1.2 + s && patchColor(r, p.x, p.y) !== r.call) {
      // step to the nearest tile of the called colour
      let bd = 1e9;
      for (let y = r.ty; y < r.ty + r.th; y++) for (let x = r.tx; x < r.tx + r.tw; x++) { const c = { x: center(x), y: center(y) }; if (patchColor(r, c.x, c.y) === r.call && tileHeight(tileAt(f, x, y)) === 0 && d(c) < bd) { bd = d(c); mx = c.x - p.x; my = c.y - p.y; } }
    }
    // --- get out of the circles
    const hot = (x: number, y: number) => w.zones.some((z) => (z.w && z.h ? Math.abs(x - z.x) < z.w / 2 + 18 && Math.abs(y - z.y) < z.h / 2 + 18 : Math.hypot(x - z.x, y - z.y) < z.r + 22) && z.delay < 1.2);
    // where a shot will be when we could be there
    const shots = w.projectiles.filter((q) => !q.fromPlayer && d(q) < 460);
    const inWay = (x: number, y: number) => { const at = Math.hypot(x - p.x, y - p.y) / 205; let n = 0; for (const q of shots) for (const t of [at, at + 0.2, at + 0.4]) { const u = Math.max(0, t - q.wait); if (Math.hypot(q.x + q.vx * u - x, q.y + q.vy * u - y) < q.radius + 22) { n++; break; } } return n; };
    const stage = room?.state === 'active' ? room.light : null;
    this.dodge.t -= 1 / 60;
    if (this.dodge.t <= 0) {
      this.dodge = { x: 0, y: 0, t: 0.32 - 0.24 * s };
      const bad = (x: number, y: number) => (hot(x, y) ? 3 : 0) + (shots.length ? inWay(x, y) : 0), now = bad(p.x, p.y);
      if (now > 0 && rng.next() < 0.45 + 0.55 * s) {
        let best = now * 10;
        for (const r2 of [45, 95, 150, 210, 275]) for (let k = 0; k < 16; k++) {
          const a = (k / 16) * 6.283, x = p.x + Math.cos(a) * r2, y = p.y + Math.sin(a) * r2;
          if (tileHeight(tileAt(f, Math.floor(x / TILE), Math.floor(y / TILE))) > 0) continue;
          const c = bad(x, y) * 10 + r2 / 40 + (stage && Math.hypot(x - stage.x, y - stage.y) > lightRadius(room!.fill) - 10 ? 8 : 0); // on stage, stay in the light if you can
          if (c < best) { best = c; this.dodge.x = Math.cos(a); this.dodge.y = Math.sin(a); }
        }
      }
    }
    if (this.dodge.x || this.dodge.y) { mx = this.dodge.x; my = this.dodge.y; }
    else if ((mx || my) && w.zones.length && rng.next() < 0.3 + 0.7 * s) {
      // do not stroll back into a circle: go round it, or wait at the edge
      const l0 = Math.hypot(mx, my), open = (a: number) => !hot(p.x + Math.cos(a) * 34, p.y + Math.sin(a) * 34) && !hot(p.x + Math.cos(a) * 16, p.y + Math.sin(a) * 16), a0 = Math.atan2(my / l0, mx / l0);
      if (!open(a0)) { const a1 = [0.6, -0.6, 1.2, -1.2, 1.8, -1.8].map((q) => a0 + q * this.side).find(open); mx = a1 === undefined ? 0 : Math.cos(a1); my = a1 === undefined ? 0 : Math.sin(a1); }
    }

    // --- lasers: keep moving away from the nearest beam, and dash if it is about to touch
    for (const b of w.beams) {
      const o = w.enemies.find((e) => e.id === b.ownerId); if (!o) continue;
      const a = Math.atan2(p.y - o.y, p.x - o.x); let da = a - b.angle; while (da > Math.PI) da -= 6.2832; while (da < -Math.PI) da += 6.2832;
      const gap = Math.abs(da) * d(o); if (Math.abs(da) > 1 || gap > 150) continue;
      const k = da > 0 ? 1 : -1; mx = -Math.sin(a) * k + (o.x - p.x) / 900; my = Math.cos(a) * k + (o.y - p.y) / 900;
      if (gap < 34 && b.delay <= 0 && p.dashCd <= 0 && rng.next() < 0.1 + 0.5 * s) { cmd.dash = true; mx = Math.sin(a) * k; my = -Math.cos(a) * k; }
      break;
    }
    // --- aim, with a human wobble
    if (tgt) {
      this.noiseT -= 1 / 60;
      if (this.noiseT <= 0) { this.noiseT = 0.22; this.noise = (rng.next() + rng.next() - 1) * (0.26 - 0.19 * s); }
      const a = Math.atan2(tgt.y - 6 - p.y, tgt.x - p.x) + this.noise;
      cmd.aimX = p.x + Math.cos(a) * 200; cmd.aimY = p.y + Math.sin(a) * 200;
      if (p.weapon.baseId === 'rail' && p.gunCharge >= 0.74) cmd.fire = false;
    } else if (goal.shoot) { cmd.aimX = goal.shoot.x; cmd.aimY = goal.shoot.y; cmd.fire = d(goal.shoot) < 300; }
    else { cmd.aimX = p.x + mx * 50; cmd.aimY = p.y + my * 50; }

    // --- parry and dash
    for (const q of w.projectiles) {
      if (q.fromPlayer || d(q) > 95) continue;
      const closing = (p.x - q.x) * q.vx + (p.y - q.y) * q.vy > 0;
      if (!closing) continue;
      if (!this.seenThreat.has(q.id)) this.seenThreat.set(q.id, rng.next() < 0.12 + 0.55 * s);
      if (!this.seenThreat.get(q.id)) continue;
      if (p.parryCd <= 0 && d(q) < 60) cmd.parry = true; else if (p.dashCd <= 0 && d(q) < 50) cmd.dash = true;
    }
    for (const e of foes) if (d(e) < enemyReach(e) && (e.state === 'windup' && e.stateT > (ENEMIES[e.type].ai.windup ?? 0.3) - 0.1 || ['lunge', 'leap', 'slash', 'bash', 'cane', 'roll'].includes(e.state)) && rng.next() < (0.02 + 0.16 * s)) { if (p.parryCd <= 0) cmd.parry = true; else cmd.dash = true; }
    for (const e of foes) if (e.state === 'charge' && d(e) < 110 && rng.next() < 0.05 + 0.3 * s) { cmd.dash = true; mx = -e.dirY; my = e.dirX; }
    if (w.shockwaves.some((v) => Math.abs(d(v) - v.r) < 34) && rng.next() < 0.1 + 0.5 * s) { if (p.parryCd <= 0) cmd.parry = true; else cmd.dash = true; }
    if (p.classId === 'slick') { cmd.burstHeld = p.count >= 12 && !!tgt && d(tgt) < 170; cmd.healHeld = !cmd.burstHeld && p.count >= 8 && p.hp < p.maxHp * 0.6; }

    // never stay wedged against something
    if (Math.hypot(p.x - this.lx, p.y - this.ly) < 0.4 && (mx || my)) this.stuck++; else this.stuck = Math.max(0, this.stuck - 2);
    this.lx = p.x; this.ly = p.y;
    // or dither on the spot
    if (!tgt && !p.menu && (mx || my)) { if (++this.dith % 180 === 0) { if (Math.hypot(p.x - this.dx, p.y - this.dy) < 40) { this.jig = 30; this.side = -this.side; this.key = ''; } this.dx = p.x; this.dy = p.y; } }
    if (this.stuck > 40) { this.jig = 24; this.stuck = 0; this.side = -this.side; this.key = ''; }
    if (this.jig-- > 0) { const a = this.side * 1.9 + Math.atan2(my, mx); mx = Math.cos(a); my = Math.sin(a); }
    const l = Math.hypot(mx, my) || 1;
    if (mx || my) { cmd.moveX = mx / l; cmd.moveY = my / l; }
    cmd.reload = p.mag === 0 || (!press && p.mag < 4);
    // --- things to pick up and use
    const near = w.pickups.find((k) => d(k) < 44 && (k.kind === 'prize' || (k.kind === 'gear' && (!p.stash || gunPower(k.gear!) > gunPower(p.weapon) * 1.05))));
    if (near && !(press && tgt)) cmd.interact = true;
    else if (goal.use && d(goal) < 84 && !press) cmd.interact = Math.floor(w.time * 60) % 12 === 0;
    if (p.stash && !press && gunPower(p.stash) > gunPower(p.weapon) * 1.05 && Math.floor(w.time * 60) % 40 === 0) cmd.switchWeapon = true;
    return cmd;
  }

  private rank(w: World, e: Enemy, d: number): number {
    let r = d;
    if (e.type === 'dripbag') r -= 3000; // the boss bar says so
    if ((e.type === 'bachelor' && e.bossRoom) || (e.type === 'riot' && e.bossRoom)) r -= 700;
    if (e.card) {
      // the 21 Club: only beat somebody whose card still leaves a way to 21
      const room = w.floor.sideRooms.find((q) => q.id === e.room)!, left = 21 - room.sum - e.card, others = w.enemies.filter((o) => o !== e && !o.dead && o.room === e.room && o.card).map((o) => o.card);
      if (left !== 0 && !canMake(others, left)) r += 3000;
    }
    if (e.type === 'rep') r -= 160;
    if (e.type === 'decoy') r += 900;
    if (ENEMIES[e.type].boss && w.enemies.some((o) => o !== e && !o.dead && o.bossRoom === e.bossRoom && d < 900 && !ENEMIES[o.type].prop && !ENEMIES[o.type].boss)) r += 200;
    if (shielded(e, e.x - w.players[0].x, e.y - w.players[0].y)) r += 260;
    if (e.state === 'idle') r += 500;
    return r;
  }
  private pool(w: World): { x: number; y: number } | null {
    const f = w.floor, p = w.players[0], b = f.bossRoom!;
    let best = null, bd = 1e9;
    for (let y = b.ty; y < b.ty + b.th; y++) for (let x = b.tx; x < b.tx + b.tw; x++) if (tileAt(f, x, y) === T_COLD) { const d = Math.hypot(center(x) - p.x, center(y) - p.y); if (d < bd) { bd = d; best = { x: center(x), y: center(y) }; } }
    return best;
  }

  private goal(w: World): { x: number; y: number; key: string; use?: boolean; shoot?: { x: number; y: number } } {
    const p = w.players[0], f = w.floor, d = (q: { x: number; y: number }) => Math.hypot(q.x - p.x, q.y - p.y), idx = w.floorIndex, s = this.o.skill;
    const at = (q: { x: number; y: number; id: number }, k: string) => ({ x: q.x, y: q.y, key: k + idx + ':' + q.id, use: true });
    const prize = w.pickups.filter((k) => k.kind === 'prize').sort((a, b) => d(a) - d(b))[0];
    if (prize && !(f.bossAwake && !f.objectiveDone)) return at(prize, 'prize');
    if (f.bossAwake && !f.objectiveDone) { const b = f.bossRoom!; return { x: center(b.tx + b.tw / 2), y: center(b.ty + b.th / 2), key: 'arena' + idx }; }
    const side = sideRoomAt(f, p.x, p.y);
    if (side?.state === 'active') return { x: side.light?.x ?? center(side.tx + side.tw / 2), y: side.light?.y ?? center(side.ty + side.th / 2), key: (side.light ? Math.floor(side.light.x / 48) + ',' + Math.floor(side.light.y / 48) : '') + 'side' + idx + side.id };
    const heart = w.pickups.filter((k) => k.kind !== 'gear' && k.kind !== 'prize' && k.age > 0.3 && d(k) < 330 && (k.kind !== 'health' || p.hp < p.maxHp - 5)).sort((a, b) => d(a) - d(b))[0];
    if (heart) return { x: heart.x, y: heart.y, key: 'pick' + heart.id };
    if (!this.o.noSpins) {
      const on = (q: { id: number }) => this.key === 'm' + idx + ':' + q.id; // once on the way to one, see it through, even if the way there leads round the back of a room
      const m = f.props.filter((q) => q.machine && this.wants(w, q.machine.kind, q.id) && (!sideRoomAt(f, q.x, q.y) || sideRoomAt(f, q.x, q.y)!.state === 'won')).sort((a, b) => (on(a) ? -1 : on(b) ? 1 : d(a) - d(b)))[0];
      if (m && (d(m) < 1500 || on(m) || f.def.kind !== 'fight')) return at(m, 'm');
    }
    const table = f.props.find((q) => q.kind === 'buffetTable' && !q.used);
    if (table && p.hp < p.maxHp * 0.7) return at(table, 'eat');
    const ride = f.props.find((q) => q.kind === 'coaster' && !q.used);
    if (ride) return at(ride, 'ride');
    const cash = f.props.find((q) => q.kind === 'cashier');
    if (cash && (this.visits.get(cash.id) ?? 0) < 1 && (p.weapon.durability < 50 || p.hp < p.maxHp * 0.6)) return at(cash, 'cash');
    if (f.def.kind === 'fight' && !f.objectiveDone) {
      // clear most of the floor (it is where the money is), then the side rooms, then the boss
      const packs = w.enemies.filter((e) => !e.bossRoom && e.state === 'idle').sort((a, b) => d(a) - d(b));
      const total = f.enemyTotal || 1, frac = 1 - packs.length / total;
      const clear = this.o.clearAll ?? (this.o.fast ? 0.45 : s > 0.8 ? 0.72 : 0.85);
      const keep = packs.find((e) => e.id === this.packs) ?? packs[0]; // stick with one target
      if (keep && frac < clear) { this.packs = keep.id; return { x: keep.x, y: keep.y, key: 'pack' + idx + ':' + keep.id }; }
      const r = f.sideRooms.find((q) => q.state === 'idle' && !this.skipRooms.has(q.id + idx * 10) && p.hp > p.maxHp * 0.5);
      if (r) return { x: center(r.tx + r.tw / 2), y: center(r.ty + r.th / 2), key: 'sr' + idx + ':' + r.id };
    }
    if (f.bossRoom && !f.objectiveDone) { const b = f.bossRoom; return { x: center(b.tx + b.tw / 2), y: center(b.ty + b.th - 3), key: 'boss' + idx }; }
    const el = f.props.find((q) => q.kind === 'elevator')!;
    return { x: el.x, y: el.y + 50, key: 'el' + idx, use: true };
  }

  /** Is this machine worth a visit right now? */
  private wants(w: World, kind: string, id: number): boolean {
    const p = w.players[0], prop = w.floor.props.find((q) => q.id === id)!, m = prop.machine!, n = this.visits.get(id) ?? 0;
    if (kind === 'bells' && (this.o.skill < 0.5 || n >= 2)) return false;
    if (kind === 'wheel' && n >= 3) return false;
    if (kind === 'plinko' && n >= 3) return false;
    if (['dumpster', 'getaway', 'rats'].includes(kind) && n >= 6) return false;
    if (n >= (this.o.spins ?? 45)) return false;
    return m.free > 0 || p.chips > machinePrice(w, p, m) * 1.15 + 20;
  }

  private menu(w: World, cmd: InputCmd): InputCmd {
    const p = w.players[0], prop = w.floor.props.find((q) => q.id === p.menu!.propId)!, s = this.o.skill;
    if (this.wait-- > 0) return cmd;
    this.wait = Math.round((0.9 - 0.5 * s) * 60);
    if (p.menu!.kind === 'elevator') { cmd.actions = [{ type: 'elevator', choice: this.o.until && w.floorIndex + 1 < this.o.until ? 'climb' : 'cashOut', theme: w.floor.next[0] }]; if (w.floor.def.kind !== 'club') cmd.actions = [{ type: 'elevator', choice: 'climb', theme: this.rng.pick(w.floor.next) }]; return cmd; }
    if (p.menu!.kind === 'cashier') {
      this.visits.set(prop.id, (this.visits.get(prop.id) ?? 0) + 0.2);
      cmd.actions = (this.visits.get(prop.id)! >= 1) ? [{ type: 'closeMenu' }] : [p.weapon.durability < 60 ? { type: 'buy', item: 'repair' } : p.hp < p.maxHp * 0.7 ? { type: 'buy', item: 'health' } : { type: 'closeMenu' }];
      return cmd;
    }
    const m = prop.machine;
    if (!m) { cmd.actions = [{ type: 'closeMenu' }]; return cmd; }
    // the live games: dig three bags, bail at x2.5, throw the cheese when the rat stops
    if (m.phase === 'spin' && m.show?.kind === 'dumpster') { const s = m.show, shut = s.bags.map((_, i) => i).filter((i) => !s.open.includes(i)); cmd.actions = [s.open.length >= 3 ? { type: 'm', op: 'skip' } : { type: 'm', op: 'dig', n: this.rng.pick(shut) }]; return cmd; }
    if (m.phase === 'spin' && m.show?.kind === 'getaway') { this.wait = 0; if (driveMult(m.busyMax - m.busy) >= 2.5) cmd.actions = [{ type: 'm', op: 'skip' }]; return cmd; }
    if (m.phase === 'spin' && m.show?.kind === 'rats') { this.wait = 0; const r = m.show.rats[m.show.pick]; if (m.show.cheese > 0 ? r.sniff > 0 && r.sniff < 0.5 : this.o.fast) cmd.actions = [{ type: 'm', op: m.show.cheese > 0 ? 'cheese' : 'skip' }]; return cmd; }
    if (m.phase === 'spin') { if (this.o.fast) { cmd.actions = [{ type: 'm', op: 'skip' }]; this.wait = 10; } return cmd; }
    if (m.phase === 'offer' && m.show?.kind === 'gunsmith') {
      const better = gunPower({ ...p.weapon, parts: m.show.parts, rarity: Math.round(m.show.parts.slice(0, 4).reduce((a, q) => a + Math.min(7, q?.rarity ?? 0), 0) / 4) }) > gunPower(p.weapon);
      cmd.actions = [{ type: 'm', op: better || m.show.feature ? 'keep' : 'leave' }];
      return cmd;
    }
    if (m.canHold && p.chips > machinePrice(w, p, m) && this.rng.next() < 0.6) { cmd.actions = [{ type: 'm', op: 'hold' }]; return cmd; }
    if (this.wants(w, m.kind, prop.id)) {
      this.visits.set(prop.id, (this.visits.get(prop.id) ?? 0) + 1);
      // lean on the bigger bets when flush
      const bets = MACHINES[m.kind].bets.length;
      if (bets > 1 && p.chips > machinePrice(w, p, m) * 9 && m.bet < bets - 1) { cmd.actions = [{ type: 'm', op: 'bet', n: 1 }]; return cmd; }
      if (bets > 1 && m.bet > 0 && p.chips < machinePrice(w, p, m) * 2) { cmd.actions = [{ type: 'm', op: 'bet', n: -1 }]; return cmd; }
      if (m.kind === 'plinko') { const low = p.weapon.parts.reduce((b, q, i) => ((q?.rarity ?? 9) < (p.weapon.parts[b]?.rarity ?? 9) ? i : b), 0); cmd.actions = [{ type: 'm', op: 'sel', n: low }, { type: 'm', op: 'risk', n: 1 }, { type: 'm', op: 'spin' }]; return cmd; }
      cmd.actions = [{ type: 'm', op: 'spin', n: 1 }];
      return cmd;
    }
    this.visits.set(prop.id, Math.max(this.visits.get(prop.id) ?? 0, 1));
    cmd.actions = [{ type: 'closeMenu' }];
    return cmd;
  }

  private routes = new Map<string, { field: Int32Array; at: number }>();
  private follow(w: World, gx: number, gy: number, key: string): { x: number; y: number } {
    const f = w.floor, p = w.players[0];
    if (key !== this.key || this.field.length !== f.w * f.h) {
      if (!this.key) this.routes.clear();
      this.key = key; this.giveUp = 0;
      const known = this.routes.get(key); // flipping between two goals should not mean planning both from scratch every frame
      if (known && w.time - known.at < 1.5 && known.field.length === f.w * f.h) this.field = known.field;
      else { this.field = flow(w, Math.floor(gx / TILE), Math.floor(gy / TILE)); if (this.routes.size > 8) this.routes.clear(); this.routes.set(key, { field: this.field, at: w.time }); }
    }
    const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
    let best = this.field[tx + ty * f.w], bx = gx, by = gy;
    if (best === 0) return { x: gx - p.x, y: gy - p.y };
    if (best < 0) best = 1e9;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = this.field[tx + dx + (ty + dy) * f.w]; if (v >= 0 && v < best) { best = v; bx = (tx + dx + 0.5) * TILE; by = (ty + dy + 0.5) * TILE; } }
    // cut corners through the middle of the tile we are on, so shoulders do not catch
    return { x: bx - p.x + ((tx + 0.5) * TILE - p.x) * 0.7, y: by - p.y + ((ty + 0.5) * TILE - p.y) * 0.7 };
  }
  debug(): string { return this.key; }
}
const enemyReach = (e: Enemy) => (e.type === 'towelboy' || e.type === 'tourist' ? 290 : e.type === 'bachelorette' || e.type === 'elvish' ? 150 : 95);

export interface RunResult { w: World; seconds: number; log: string[]; line: string }
export function playRun(seed: number, o: BotOpts): RunResult {
  const w = createWorld(seed, [o.classId ?? 'kenny']), bot = new Bot(seed, o), log: string[] = [];
  if (o.startFloor) enterFloor(w, o.startFloor, o.theme);
  let steps = 0, last = -1, enter = 0, fightAt = 0;
  const p = w.players[0];
  let tally: Record<string, number> = { found: 0, back: 0, bet: 0, charms: 0, menu: 0 };
  const note = () => `F${last + 1} ${w.floor.def.theme}`;
  let label = note();
  while (w.status === 'playing' && !(o.until && w.floorIndex >= o.until - 1) && steps < 3600 * (o.minutes ?? 60)) {
    if (o.unkillable) p.hp = Math.max(p.hp, p.maxHp);
    if (w.floorIndex !== last) {
      if (last >= 0) { log.push(`${label} ${Math.round((steps - enter) / 60)}s hp${Math.round(p.hp)}/${p.maxHp} ${p.weapon.rarity}${p.weapon.baseId}(${Math.round(gunPower(p.weapon) * damageMult(p, w.floorIndex))}) ch${charmCount(p)} $${p.chips} sp${w.stats.spins}${fightAt ? ' boss' + fightAt + 's' : ''} ${JSON.stringify({ ...tally, menu: Math.round(tally.menu / 60) }).replace(/"/g, '')}`); tally = { found: 0, back: 0, bet: 0, charms: 0, menu: 0 }; }
      last = w.floorIndex; enter = steps; label = `F${last + 1} ${w.floor.def.theme}`; fightAt = 0;
    }
    if (w.floor.bossAwake && w.floor.fightT) fightAt = Math.round(w.floor.fightT);
    const n0 = charmCount(p);
    step(w, { 0: bot.input(w) });
    let found = 0;
    for (const e of w.events) { if (e.type === 'pickup' && e.kind === 'chips') found += e.value; if (e.type === 'spinEnd') { const m = w.floor.props.find((q) => q.id === e.propId)?.machine; if (m) { tally.back += m.won; tally.bet += m.paid; tally[m.kind] = (tally[m.kind] ?? 0) + 1; } } }
    tally.found += found; tally.charms += charmCount(p) - n0; if (w.frozen) tally.menu++;
    w.events.length = 0; steps++;
  }
  const boss = w.enemies.find((e) => e.bossRoom && ENEMIES[e.type].boss);
  if (w.status === 'playing') {
    const f = w.floor, tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE), rows: string[] = [];
    for (let y = ty - 7; y <= ty + 7; y++) { let r = ''; for (let x = tx - 14; x <= tx + 14; x++) r += x === tx && y === ty ? '@' : ' #=bw#.:~'[tileAt(f, x, y)]; rows.push(r); }
    const mm = f.props.find((q) => q.id === p.menu?.propId)?.machine; if (mm) log.push(JSON.stringify({ ...mm, show: mm.show?.kind }) + ' price ' + machinePrice(w, p, mm) + ' chips ' + p.chips);
    log.push(rows.join('\n   '), w.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < 700).map((e) => `${e.type}:${e.state} ${Math.round(e.x - p.x)},${Math.round(e.y - p.y)}`).join(' | '), 'goal foe: ' + JSON.stringify(w.enemies.filter((e) => bot.debug().endsWith(':' + e.id)).map((e) => [e.type, e.state, Math.floor(e.x / TILE), Math.floor(e.y / TILE), tileAt(f, Math.floor(e.x / TILE), Math.floor(e.y / TILE))])), JSON.stringify(p.menu) + ' picks ' + p.picks.length + ' ' + JSON.stringify(f.props.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 200).map((q) => [q.kind, q.id, Math.round(q.x - p.x), Math.round(q.y - p.y), q.machine?.phase])));
  }
  const line = `seed ${seed} skill ${o.skill} ${o.classId ?? 'kenny'}: ${w.status} F${w.floorIndex + 1} ${w.floor.def.theme} after ${(steps / 3600).toFixed(1)}min kills ${w.stats.kills} spins ${w.stats.spins} charms ${charmCount(p)}${w.status === 'won' ? '' : ` | ${w.floor.bossAwake && boss ? `boss ${boss.type}:${boss.state} ph${boss.phase} ${Math.round((boss.hp / boss.maxHp) * 100)}%` : 'on the floor'} goal ${bot.debug()} at ${Math.floor(p.x / TILE)},${Math.floor(p.y / TILE)}`}`;
  return { w, seconds: steps / 60, log, line };
}
