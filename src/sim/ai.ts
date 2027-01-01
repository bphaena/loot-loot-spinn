// The moves every enemy and boss shares: walking, aiming, swinging, and shot patterns.

import { BOSS_TUNE, DIFFICULTY, GUEST_TUNE, ELITES, PARRY, TILE } from '../data/balance';
import { ENEMIES, hpScale } from '../data/enemies';
import { gunStats } from './charms';
import { blocked, damagePlayer, dist, hurtEnemy, moveBody, newId, parrySuccess, rngOf, spawnProjectile, zoneAt } from './core';
import { inBossRoom, tileAtWorld, tileHeight } from './map';
import { clearLine, dirToPlayer } from './path';
import type { Enemy, Player, Projectile, World, Zone } from './types';

export function spawnEnemy(w: World, type: string, x: number, y: number, level: number, elite = ''): Enemy {
  const def = ENEMIES[type], rng = rngOf(w), fd = w.floor.def;
  const hp = Math.max(1, Math.round(def.hp * hpScale(level, def.boss) * fd.hpMult * DIFFICULTY.enemyHp * (def.boss ? BOSS_TUNE.hp : def.prop ? 1 : GUEST_TUNE.hp)
    * (elite ? ELITES[elite].hp : 1) * (w.floor.rule === 'tough' ? 1.35 : 1)));
  const e: Enemy = {
    id: newId(w), type, level, x, y, hp, maxHp: hp,
    state: type === 'security' ? 'guard' : 'idle', stateT: 0,
    cd: rng.range(0.5, 1.5), cd2: rng.range(3, 6),
    dirX: 0, dirY: 1, homeX: x, homeY: y, facing: 1, moving: false, hurtT: 0,
    buffT: type === 'pitboss' ? def.ai.randomCounterEvery : type === 'bigpharma' ? def.ai.blinkEvery : 0,
    stunT: 0, kx: 0, ky: 0, n: 0, a: rng.range(0, 6.28), atk: 0, t2: 0, pot: 0,
    elite, shield: type === 'bather' ? def.ai.ring : elite === 'insured' ? 5 : 0,
    burnT: 0, burnDps: 0, burnBy: -1, chill: 0, frozenT: 0, markT: 0, markAmt: 0, zapT: 0,
    open: 0, room: -1, card: 0, count: 0, recent: 0, list: [],
    angry: false, seed: rng.next(), targetId: -1, phase: 1, bossRoom: false, dead: false,
  };
  w.enemies.push(e);
  return e;
}

export function setState(e: Enemy, s: string) { e.state = s; e.stateT = 0; e.n = 0; }

export function go(w: World, e: Enemy, tx: number, ty: number, speed: number, dt: number): boolean {
  const dx = tx - e.x, dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return false;
  return goDir(w, e, dx / d, dy / d, speed, dt);
}
/** Walk toward a player, going around walls and furniture when they are in the way. */
export function chase(w: World, e: Enemy, p: Player, speed: number, dt: number): void {
  const v = dirToPlayer(w, e, p, ENEMIES[e.type].radius);
  goDir(w, e, v.x, v.y, speed, dt);
}
/** Returns false if it ran into something. */
export function goDir(w: World, e: Enemy, nx: number, ny: number, speed: number, dt: number): boolean {
  const r = ENEMIES[e.type].radius;
  const def = ENEMIES[e.type];
  if (e.elite === 'wired') speed *= 1.4;
  if (w.floor.rule === 'fast') speed *= 1.3;
  if (e.buffT > 0 && !def.boss && e.type !== 'bachelor') speed *= 1.35; // fired up by a bridesmaid
  if (e.chill > 0) speed *= 1 - 0.45 * Math.min(1, e.chill);
  const ox = e.x, oy = e.y, step = speed * DIFFICULTY.enemySpeed * dt;
  moveBody(w.floor, e, nx * step, ny * step, r, def.fly ? 1e6 : 0, true);
  if (def.fly) { e.x = Math.max(TILE, Math.min((w.floor.w - 1) * TILE, e.x)); e.y = Math.max(TILE, Math.min((w.floor.h - 1) * TILE, e.y)); }
  if (Math.abs(nx) > 0.2) e.facing = nx > 0 ? 1 : -1;
  e.moving = true;
  return Math.hypot(e.x - ox, e.y - oy) > step * 0.5;
}
export function aimAt(e: Enemy, p: Player) {
  const d = dist(e.x, e.y, p.x, p.y) || 1;
  e.dirX = (p.x - e.x) / d; e.dirY = (p.y - e.y) / d;
  e.facing = e.dirX >= 0 ? 1 : -1;
}
export const aimAngle = (e: Enemy) => Math.atan2(e.dirY, e.dirX);

/** Is there a clear straight line (no wall or furniture) between this enemy and the player? */
export function sees(w: World, e: Enemy, p: Player): boolean {
  return clearLine(w.floor, e.x, e.y, p.x, p.y);
}

/**
 * An attack that is not a shot reaches a player. Parry it at the right moment and you take nothing, stun the
 * attacker and hit back.
 */
export function touch(w: World, e: Enemy, p: Player, damage: number, unblockable = false): '' | 'hit' | 'parry' {
  if (p.dead || p.inSafeRoom) return '';
  if (!unblockable && p.parryT > 0) {
    const st = gunStats(p);
    parrySuccess(w, p, true);
    setState(e, 'chase');
    e.cd = Math.max(e.cd, 0.8);
    e.stunT = Math.max(e.stunT, ENEMIES[e.type].boss ? PARRY.bossStunTime : PARRY.stunTime);
    hurtEnemy(w, e, st.damage * st.pellets * PARRY.counterWeaponMult * (1 + st.parryBonus), p);
    return 'parry';
  }
  return damagePlayer(w, p, damage) ? 'hit' : '';
}
/** A melee swing at everyone within range. Returns true once it has landed or been parried. */
export function strike(w: World, e: Enemy, range: number, damage: number, unblockable = false): boolean {
  for (const p of w.players) if (dist(e.x, e.y, p.x, p.y) < range + 13 && touch(w, e, p, damage, unblockable)) return true;
  return false;
}
export function shove(p: Player, dx: number, dy: number, speed: number): void {
  const d = Math.hypot(dx, dy) || 1;
  p.kx = (dx / d) * speed; p.ky = (dy / d) * speed;
}
/** A ring that rolls out along the floor. */
export function wave(w: World, e: Enemy, speed: number, reach: number, damage: number): void {
  w.shockwaves.push({ id: newId(w), x: e.x, y: e.y, r: 20, maxR: reach, speed, damage, hit: [], dead: false });
  w.events.push({ type: 'shockwave', x: e.x, y: e.y });
}
export const text = (w: World, e: Enemy, up: number, t: string, color: number): void => { w.events.push({ type: 'text', x: e.x, y: e.y - up, text: t, color }); };
export const sound = (w: World, name: string): void => { w.events.push({ type: 'sound', name }); };

// ------------------------------------------------------------------ shot patterns

export type Shot = Partial<Projectile>;
export function shoot(w: World, e: Enemy, kind: Projectile['kind'], angle: number, speed: number, damage: number, o: Shot = {}) {
  spawnProjectile(w, { kind, x: e.x, y: e.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, damage, radius: 6, life: 2.6, ...o });
}
export function fan(w: World, e: Enemy, kind: Projectile['kind'], count: number, arc: number, speed: number, damage: number, base = aimAngle(e), o: Shot = {}) {
  for (let i = 0; i < count; i++) shoot(w, e, kind, count === 1 ? base : base - arc / 2 + (arc * i) / (count - 1), speed, damage, o);
}
export function ring(w: World, e: Enemy, kind: Projectile['kind'], count: number, speed: number, damage: number, offset = 0, o: Shot = {}) {
  for (let i = 0; i < count; i++) shoot(w, e, kind, offset + (i / count) * Math.PI * 2, speed, damage, o);
}
export const zone = zoneAt;

// Patterns that use the whole boss room. Every one shows a warning first and always leaves a way through.

/** The boss room (or this guest's challenge room) in pixels (or a box around the boss, if he was let out on the open floor). */
export function arena(w: World, e: Enemy): { x0: number; y0: number; x1: number; y1: number } {
  const b = e.bossRoom ? w.floor.bossRoom : w.floor.sideRooms.find((r) => r.id === e.room);
  return b ? { x0: b.tx * TILE, y0: b.ty * TILE, x1: (b.tx + b.tw) * TILE, y1: (b.ty + b.th) * TILE } : { x0: e.x - 620, y0: e.y - 460, x1: e.x + 620, y1: e.y + 460 };
}
const box = (w: World, x0: number, y0: number, x1: number, y1: number, delay: number, damage: number, look: Zone['look']) => {
  if (x1 - x0 > 16 && y1 - y0 > 16) zoneAt(w, (x0 + x1) / 2, (y0 + y1) / 2, 0, delay, damage, { w: x1 - x0, h: y1 - y0, look });
};
/** A row of shots along one whole wall that rolls across the room, with holes in it near the player. */
export function curtain(w: World, e: Enemy, from: 'left' | 'right' | 'top' | 'bottom', kind: Projectile['kind'], speed: number, damage: number, t: { x: number; y: number }, hole: number, o: Shot = {}): void {
  const a = arena(w, e), rng = rngOf(w), flat = from === 'top' || from === 'bottom', step = 46;
  const lo = (flat ? a.x0 : a.y0) + 24, hi = (flat ? a.x1 : a.y1) - 24, me = flat ? t.x : t.y;
  const holes = [me + rng.range(90, 230) * (rng.chance(0.5) ? 1 : -1), me + rng.range(330, 520), me - rng.range(330, 520)].map((h) => Math.max(lo + hole / 2, Math.min(hi - hole / 2, h)));
  for (let q = lo; q <= hi; q += step) {
    if (holes.some((h) => Math.abs(q - h) < hole / 2)) continue;
    const x = flat ? q : from === 'left' ? a.x0 + 20 : a.x1 - 20, y = flat ? (from === 'top' ? a.y0 + 20 : a.y1 - 20) : q;
    if (tileHeight(tileAtWorld(w.floor, x, y)) > 20) continue;
    spawnProjectile(w, { kind, x, y, vx: from === 'left' ? speed : from === 'right' ? -speed : 0, vy: from === 'top' ? speed : from === 'bottom' ? -speed : 0, damage, radius: 9, life: 2200 / speed, wait: 0.35, ...o });
  }
}
/** Stripes across the room, one of them right under the player. */
export function lanes(w: World, e: Enemy, upright: boolean, thick: number, space: number, delay: number, damage: number, t: { x: number; y: number }, look: Zone['look']): void {
  const a = arena(w, e), lo = upright ? a.x0 : a.y0, hi = upright ? a.x1 : a.y1, me = (upright ? t.x : t.y) + rngOf(w).range(-thick * 0.3, thick * 0.3);
  for (let q = me - Math.ceil((me - lo) / space) * space; q < hi + thick; q += space) {
    const u = Math.max(lo, q - thick / 2), v = Math.min(hi, q + thick / 2);
    if (upright) box(w, u, a.y0, v, a.y1, delay, damage, look); else box(w, a.x0, u, a.x1, v, delay, damage, look);
  }
}
/** The room in equal columns: all of them go off except `safe` of them. */
export function columns(w: World, e: Enemy, n: number, safe: number, delay: number, damage: number, t: { x: number; y: number }, look: Zone['look']): void {
  const a = arena(w, e), rng = rngOf(w), wide = (a.x1 - a.x0) / n, mine = Math.floor((t.x - a.x0) / wide);
  // one way out is always next door, on whichever side is nearer
  const near = (t.x - a.x0) / wide - mine > 0.5 ? 1 : -1, ok = new Set<number>([Math.max(0, Math.min(n - 1, mine + (mine <= 0 ? 1 : mine >= n - 1 ? -1 : near)))]);
  while (ok.size < safe) { const k = rng.int(0, n - 1); if (k !== mine) ok.add(k); }
  for (let i = 0; i < n; i++) if (!ok.has(i)) box(w, a.x0 + i * wide + 5, a.y0, a.x0 + (i + 1) * wide - 5, a.y1, delay, damage, look);
}
/** A dance floor: every other square goes off. `odd` picks which half. */
export function checker(w: World, e: Enemy, cell: number, odd: number, delay: number, damage: number, t: { x: number; y: number }, look: Zone['look']): void {
  const a = arena(w, e), ci = Math.floor((t.x - a.x0) / cell), cj = Math.floor((t.y - a.y0) / cell);
  for (let j = cj - 3; j <= cj + 3; j++) for (let i = ci - 5; i <= ci + 5; i++) {
    if (((i + j) & 1) !== odd) continue;
    box(w, Math.max(a.x0, a.x0 + i * cell + 4), Math.max(a.y0, a.y0 + j * cell + 4), Math.min(a.x1, a.x0 + (i + 1) * cell - 4), Math.min(a.y1, a.y0 + (j + 1) * cell - 4), delay, damage, look);
  }
}
/** A wall of blasts that sweeps through the room in steps, with one gap to run for. */
export function march(w: World, e: Enemy, down: boolean, steps: number, gap: number, delay: number, beat: number, damage: number, t: { x: number; y: number }, look: Zone['look']): void {
  const a = arena(w, e), rng = rngOf(w), tall = (a.y1 - a.y0) / steps;
  let g = t.x + rng.range(100, 260) * (rng.chance(0.5) ? 1 : -1);
  for (let i = 0; i < steps; i++) {
    g = Math.max(a.x0 + gap / 2 + 20, Math.min(a.x1 - gap / 2 - 20, g));
    const row = down ? i : steps - 1 - i, y0 = a.y0 + row * tall + 3, y1 = y0 + tall - 6;
    box(w, a.x0, y0, g - gap / 2, y1, delay + i * beat, damage, look); box(w, g + gap / 2, y0, a.x1, y1, delay + i * beat, damage, look);
    g += rng.range(-90, 90);
  }
}
/** A random clear spot in the boss room, between min and max pixels from (x, y). */
export function roomSpot(w: World, e: Enemy, x: number, y: number, min: number, max: number, needLine: boolean): { x: number; y: number } | null {
  const rng = rngOf(w), f = w.floor, r = ENEMIES[e.type].radius + 6;
  for (let i = 0; i < 16; i++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(min, max);
    const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d;
    if (f.bossRoom && inBossRoom(f, sx, sy) !== inBossRoom(f, e.x, e.y)) continue;
    if (blocked(f, sx, sy, r, 0, true)) continue;
    if (needLine && !clearLine(f, e.x, e.y, sx, sy)) continue;
    return { x: sx, y: sy };
  }
  return null;
}

