// THE HIGH ROLLER COASTER. The cart drives itself; you aim, shoot, lean and duck.
// Prizes that cannot be won anywhere else, one ride per visit, and nobody can die on it.

import { econ, ENDLESS, TILE } from '../data/balance';
import { COASTER } from '../data/coaster';
import { floorDef } from '../data/floors';
import { spawnEnemy } from './ai';
import { charmPick, damagePlayer, dist, dropChips, newId, rngOf, spawnProjectile } from './core';
import { charmTier } from './charms';
import { makeGear, rollGear, rollTier } from './gear';
import { buildFloor, railY } from './map';
import type { Enemy, InputCmd, Pick, Player, World } from './types';

const C = COASTER;
const mult = (combo: number) => Math.min(C.comboMax, 1 + Math.floor(combo / C.comboStep));
export const comboMult = mult;
export const coasterTier = (score: number) => { let i = 0; C.tiers.forEach((t, k) => { if (score >= t.score) i = k; }); return i; };

/** Climb in: the rest floor waits where it is while you ride. */
export function boardCoaster(w: World, p: Player): void {
  for (const q of w.players) { q.weapon.mag = q.mag; q.weapon.reserve = q.reserve; }
  w.side = { floor: w.floor, enemies: w.enemies, pickups: w.pickups, x: p.x, y: p.y, weapons: w.players.map((q) => q.weapon) };
  const rng = rngOf(w);
  w.floor = buildFloor(floorDef(w.floorIndex, 'coaster', ENDLESS), w.floorIndex, rng, { next: () => newId(w) });
  w.enemies = []; w.pickups = []; w.projectiles = []; w.zones = []; w.shockwaves = []; w.beams = [];
  const length = (w.floor.w - 6) * TILE;
  w.floor.coaster = {
    t: 0, dist: 3 * TILE, length, speed: 0, score: 0, combo: 0, comboT: 0, best: 0, shots: 0, hits: 0, lean: 0, done: false, duckT: 0,
    bars: Array.from({ length: C.bars }, (_, i) => ({ at: ((i + 1.2) / (C.bars + 1)) * length + rng.range(-200, 200), hit: false })),
  };
  w.floor.spawnT = 0;
  for (const q of w.players) {
    q.weapon = makeGear(newId(w), 'blaster', 0); q.mag = q.weapon.mag; q.reserve = 0; q.reloadT = 0; q.burstLeft = 0; q.gunCharge = 0; q.menu = null;
    q.x = 3 * TILE; q.y = railY(q.x);
  }
  w.events.push({ type: 'floor', index: w.floorIndex });
}

/** Where the cart is, and what the player is doing in it. Called instead of ordinary walking. */
export function ridePlayer(w: World, p: Player, cmd: InputCmd, dt: number): void {
  const c = w.floor.coaster!;
  c.lean += (cmd.moveY * C.lean - c.lean) * Math.min(1, dt * 9);
  p.x = c.dist; p.y = railY(c.dist) + c.lean;
  p.moving = false;
  c.duckT -= dt;
  if (cmd.dash && c.duckT <= -0.15) { c.duckT = C.duckTime; w.events.push({ type: 'dash', x: p.x, y: p.y }); }
  p.dashT = 0;
  if (c.duckT > 0) p.invuln = Math.max(p.invuln, 0.05);
}

function score(w: World, x: number, y: number, points: number): void {
  const c = w.floor.coaster!, v = points > 0 ? points * mult(c.combo) : points;
  c.score = Math.max(0, c.score + v);
  w.events.push({ type: 'score', x, y, points: v, combo: mult(c.combo) });
}

export function stepCoaster(w: World, dt: number): void {
  const c = w.floor.coaster!, rng = rngOf(w);
  if (c.done) return;
  c.t += dt;
  const slope = (railY(c.dist + 30) - railY(c.dist - 30)) / 60;
  const want = c.t < C.startDelay ? 0 : C.speed * (1 + slope * C.slope);
  c.speed += (want - c.speed) * Math.min(1, dt * 2.5);
  c.dist += c.speed * dt;
  const k = c.dist / c.length;

  // targets pop up ahead
  w.floor.spawnT -= dt;
  if (c.t > C.startDelay - 1.2 && w.floor.spawnT <= 0 && k < 0.94) {
    w.floor.spawnT = C.every + (C.everyEnd - C.every) * k;
    const def = rng.weighted(C.targets, (t) => t.w * (t.id === 'thug' || c.t > 9 ? 1 : 0.3));
    const x = c.dist + C.spawnAhead * rng.range(0.55, 1), side = rng.chance(0.5) ? 1 : -1;
    const e = spawnEnemy(w, 'target', x, Math.max(70, Math.min(w.floor.h * TILE - 70, railY(x) + side * rng.range(110, 285))), 1);
    e.hp = e.maxHp = 1; e.state = 'up'; e.count = C.targets.indexOf(def); e.cd = def.shoots || 99; e.homeY = e.y; e.angry = true;
  }
  const p = w.players.find((q) => !q.dead);
  for (const e of w.enemies) {
    if (e.dead) continue;
    e.stateT += dt; e.hurtT -= dt;
    const def = C.targets[e.count];
    if (def.id === 'gold') e.y = e.homeY + Math.sin(e.stateT * 4) * 46;
    if (def.shoots && p && e.x > p.x - 60) {
      e.cd -= dt;
      if (e.cd <= 0) {
        e.cd = 99;
        const d = dist(e.x, e.y, p.x, p.y) || 1;
        spawnProjectile(w, { kind: 'card', x: e.x, y: e.y, vx: ((p.x - e.x) / d) * 330 + c.speed * 0.8, vy: ((p.y - e.y) / d) * 330, damage: C.shotDamage, life: 2.5 });
      }
    }
    if (e.x < c.dist - 620) e.dead = true;
  }

  // low signs: duck or be sorry
  for (const b of c.bars) if (!b.hit && c.dist >= b.at) {
    b.hit = true;
    if (!p) continue;
    if (c.duckT > 0) score(w, p.x, p.y - 40, 200);
    else { c.combo = 0; score(w, p.x, p.y - 40, -C.barPenalty); damagePlayer(w, p, 10); w.events.push({ type: 'text', x: p.x, y: p.y - 70, text: 'BONK! (SHIFT ducks)', color: 0xff8a8a }); w.events.push({ type: 'sound', name: 'hurt' }); }
  }
  c.best = Math.max(c.best, c.combo);
  c.comboT -= dt;
  if (c.comboT <= 0 && c.combo > 0) { c.combo = Math.max(0, c.combo - C.comboStep); c.comboT = 0.6; }
  if (c.dist >= c.length) finishRide(w);
}

/** A cutout was shot. */
export function targetHit(w: World, e: Enemy): void {
  const c = w.floor.coaster;
  if (!c || e.dead) return;
  e.dead = true;
  const def = C.targets[e.count];
  c.hits++;
  if (def.points < 0) { c.combo = 0; w.events.push({ type: 'text', x: e.x, y: e.y - 40, text: 'THAT WAS SOMEBODY\'S GRANDMA', color: 0xff5a5a }); w.events.push({ type: 'sound', name: 'deny' }); }
  else { c.combo++; c.comboT = C.comboTime; w.events.push({ type: 'sound', name: 'hit' }); }
  score(w, e.x, e.y, def.points);
  w.events.push({ type: 'broke', x: e.x, y: e.y, look: 'target' });
  if (def.id === 'barrel') {
    w.events.push({ type: 'explosion', x: e.x, y: e.y, r: 170 });
    for (const o of w.enemies) if (!o.dead && C.targets[o.count].points > 0 && dist(o.x, o.y, e.x, e.y) < 170) targetHit(w, o);
  }
}

function finishRide(w: World): void {
  const c = w.floor.coaster!, side = w.side!, rng = rngOf(w), i = w.floorIndex;
  c.done = true;
  const tier = coasterTier(c.score), n = C.tiers[tier].prizes;
  w.floor = side.floor; w.enemies = side.enemies; w.pickups = side.pickups; w.projectiles = [];
  w.side = null;
  for (const p of w.players) {
    p.weapon = side.weapons[w.players.indexOf(p)]; p.mag = p.weapon.mag; p.reserve = p.weapon.reserve; p.reloadT = 0; p.fireCd = 0.3;
    p.x = side.x; p.y = side.y; p.kx = p.ky = 0;
    if (n >= 1) p.picks.push(charmPick(w, `${C.tiers[tier].name}: RIDE EXCLUSIVE`, 3, 'ride'));
    if (n >= 2) {
      const r = rollTier(rng, i, 1.4), not = [p.weapon.baseId], pick: Pick = { title: `${C.tiers[tier].name}: PRIZE COUNTER GUN`, options: [], chips: Math.round(80 * econ(i)) };
      for (let k = 0; k < 3; k++) { const g = rollGear(newId(w), rng, r, not); not.push(g.baseId); pick.options.push({ kind: 'gun', gear: g }); }
      p.picks.push(pick);
    }
    if (n >= 3) p.picks.push(charmPick(w, 'GOLD: ONE MORE', Math.max(2, charmTier(rng, i, 1.5))));
  }
  dropChips(w, side.x, side.y + 40, C.consolation * econ(i) * (1 + tier));
  w.events.push({ type: 'floor', index: -1 });
  w.events.push({ type: 'text', x: side.x, y: side.y - 80, text: `${C.tiers[tier].name}!  ${c.score.toLocaleString()} points`, color: 0xffd23e });
}
