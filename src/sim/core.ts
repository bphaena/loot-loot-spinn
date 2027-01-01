// Shared game-rule helpers: movement against the map, damage, kills, drops, the jackpot meter.

import { CHIP_DENOMS, DEBUFFS, DIFFICULTY, DROPS, ENDLESS, JACKPOT, JIMMY, KENNY, KILL_REWARD, PARRY, PLAYER, SLICK, TILE } from '../data/balance';
import { RUN_FLOORS } from '../data/floors';
import { CLASSES } from '../data/classes';
import { ENEMIES, LEVEL_SCALING } from '../data/enemies';
import { effectiveStats, rollGear } from './gear';
import { elevatorOf, inVault, isSafeTile, tileAt, tileHeight } from './map';
import { Rng } from './rng';
import { T_BOSS, T_CRACK, T_FLOOR, type Enemy, type Floor, type Gear, type Pickup, type Player, type Projectile, type World } from './types';

// One random stream per world. Kept outside the World object so the World stays plain data.
const rngs = new WeakMap<World, Rng>();
export function rngOf(w: World): Rng {
  let r = rngs.get(w);
  if (!r) { r = new Rng(w.seed); rngs.set(w, r); }
  return r;
}
export const newId = (w: World) => w.nextId++;

export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

/** Is a circle at (x,y) blocked by the map? z = how high the thing is off the ground. */
export function blocked(f: Floor, x: number, y: number, r: number, z: number, isEnemy: boolean): boolean {
  const x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE);
  const y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
    const t = tileAt(f, tx, ty);
    const solid = tileHeight(t) > z + 6 || (isEnemy && isSafeTile(t));
    if (!solid) continue;
    // circle vs tile rectangle
    const cx = Math.max(tx * TILE, Math.min(x, (tx + 1) * TILE));
    const cy = Math.max(ty * TILE, Math.min(y, (ty + 1) * TILE));
    if ((x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r) return true;
  }
  return false;
}

/** Move with sliding along walls. Returns true if it moved at all. */
export function moveBody(f: Floor, b: { x: number; y: number }, dx: number, dy: number, r: number, z: number, isEnemy: boolean): boolean {
  let moved = false;
  // If we are somehow already overlapping an obstacle (for example after dropping off the edge of a
  // table), shrink to a point so we can always walk back out instead of being frozen in place.
  if (blocked(f, b.x, b.y, r, z, isEnemy)) r = 1;
  if (dx !== 0 && !blocked(f, b.x + dx, b.y, r, z, isEnemy)) { b.x += dx; moved = true; }
  if (dy !== 0 && !blocked(f, b.x, b.y + dy, r, z, isEnemy)) { b.y += dy; moved = true; }
  return moved;
}

/** How big an enemy's body is (Big Pharma grows in his second phase). */
export function enemyRadius(e: Enemy): number {
  const def = ENEMIES[e.type];
  return def.radius * (e.type === 'bigpharma' && e.phase === 2 ? def.ai.giantScale : 1);
}

/** How far out a player's parry (or Slick's Focus ring) reaches. */
export function parryRadius(p: Player): number {
  return p.classId === 'slick' ? SLICK.radius : PARRY.radius;
}

/** Class bonuses. Jimmy's buzz raises all three; withdrawal drags two of them down. */
export function classDamageMult(p: Player): number {
  return p.classId === 'jimmy' ? (1 + p.buzz * JIMMY.damagePerBuzz) * (p.withdrawal ? JIMMY.withdrawalDamage : 1) : 1;
}
export function classFireRateMult(p: Player): number {
  return p.classId === 'jimmy' ? 1 + p.buzz * JIMMY.fireRatePerBuzz : 1;
}
export function classSpeedMult(p: Player): number {
  return p.classId === 'jimmy' ? (1 + p.buzz * JIMMY.speedPerBuzz) * (p.withdrawal ? JIMMY.withdrawalSpeed : 1) : 1;
}

/** Endless mode: which time round the ten floors this is (0 = the first), and how much luckier loot is. */
export function lapOf(w: World): number {
  return Math.floor(w.floorIndex / RUN_FLOORS.length);
}
export function luck(w: World, base: number): number {
  return base * (1 + lapOf(w) * ENDLESS.luckPerLap);
}

/** Slick soaks something up into his count. */
export function addCount(p: Player, n: number): void {
  p.count = Math.min(SLICK.maxCount, p.count + n);
  p.focusGot += n;
}

/** The player's parry caught something. */
export function parrySuccess(w: World, p: Player, melee: boolean): void {
  if (p.classId === 'slick') {
    // Focus stays up: a blocked melee hit or shockwave just adds to the count
    addCount(p, SLICK.meleeCount);
    p.parryFlash = 0.3;
    p.invuln = Math.max(p.invuln, PARRY.successInvuln);
    w.stats.parries++;
    w.events.push({ type: 'parry', x: p.x, y: p.y, melee });
    return;
  }
  p.parryCd = 0;
  p.parryFlash = 0.3;
  p.invuln = Math.max(p.invuln, PARRY.successInvuln);
  w.stats.parries++;
  w.events.push({ type: 'parry', x: p.x, y: p.y, melee });
}

/** A player's shot (or a dash or a blast, which bring it down at once) meets a wall at (x, y). True if it was a cracked one. */
export function hitCrack(w: World, x: number, y: number, smash: boolean): boolean {
  const f = w.floor, i = Math.floor(y / TILE) * f.w + Math.floor(x / TILE);
  if (f.tiles[i] !== T_CRACK) return false;
  const c = f.cracks.find((q) => q.tiles.includes(i));
  if (!c) return false;
  c.hp -= smash ? c.hp : 1;
  if (c.hp > 0) { w.events.push({ type: 'crackHit', x, y }); return true; }
  for (const t of c.tiles) f.tiles[t] = T_FLOOR;
  f.cracks = f.cracks.filter((q) => q !== c);
  const side = c.vertical ? [TILE, 0] : [0, TILE];
  w.events.push({ type: 'crackBroken', x: c.x, y: c.y, vertical: c.vertical, vault: inVault(f, c.x + side[0], c.y + side[1]) || inVault(f, c.x - side[0], c.y - side[1]) });
  return true;
}

/** A blast: hurts every enemy within r. */
export function explodeAt(w: World, x: number, y: number, r: number, damage: number, by: Player | null): void {
  w.events.push({ type: 'explosion', x, y, r });
  if (by) for (const c of w.floor.cracks.slice()) for (const i of c.tiles) {
    const cx = ((i % w.floor.w) + 0.5) * TILE, cy = (Math.floor(i / w.floor.w) + 0.5) * TILE;
    if (dist(x, y, cx, cy) < r + TILE / 2 && hitCrack(w, cx, cy, true)) break;
  }
  for (const e of w.enemies) {
    if (e.dead) continue;
    const d = dist(x, y, e.x, e.y);
    if (d > r + enemyRadius(e)) continue;
    hurtEnemy(w, e, damage, by);
    if (!ENEMIES[e.type].boss && d > 1) { e.kx += ((e.x - x) / d) * 120; e.ky += ((e.y - y) / d) * 120; }
  }
}

export function nearestPlayer(w: World, x: number, y: number, includeSafe = false): Player | null {
  let best: Player | null = null, bd = Infinity;
  for (const p of w.players) {
    if (p.dead || (!includeSafe && p.inSafeRoom)) continue;
    const d = dist(x, y, p.x, p.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

export function spawnProjectile(w: World, o: Partial<Projectile> & { kind: Projectile['kind']; x: number; y: number; vx: number; vy: number; damage: number }): Projectile {
  const p: Projectile = {
    id: newId(w), fromPlayer: false, ownerId: -1, z: 12, radius: 5, life: 1.6, pierce: 0, bounces: 0, look: o.kind,
    chipValue: 0, chipIdx: 0, charged: false, homing: 0, explode: 0, knockback: 0, effect: '', unblockable: false, parried: false, hit: [], dead: false, ...o,
  };
  w.projectiles.push(p);
  return p;
}

export function spawnPickup(w: World, kind: Pickup['kind'], x: number, y: number, value: number, gear?: Gear, burst = 120): Pickup {
  const rng = rngOf(w);
  const a = rng.range(0, Math.PI * 2), s = rng.range(0.3, 1) * burst;
  const p: Pickup = { id: newId(w), kind, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, value, gear, age: 0, dead: false };
  w.pickups.push(p);
  return p;
}

/** Drop a pile of chips worth `total`, as a handful of chip pickups. */
export function dropChips(w: World, x: number, y: number, total: number, burst = 120): void {
  total = Math.round(total);
  if (total <= 0) return;
  let pieces = 0;
  for (let i = CHIP_DENOMS.length - 1; i >= 0 && total > 0; i--) {
    const v = CHIP_DENOMS[i].value;
    while (total >= v && pieces < 9) { spawnPickup(w, 'chips', x, y, v, undefined, burst); total -= v; pieces++; }
  }
  if (total > 0) spawnPickup(w, 'chips', x, y, total, undefined, burst);
}

export function chipIdxForValue(value: number): number {
  let idx = 0;
  for (let i = 0; i < CHIP_DENOMS.length; i++) if (CHIP_DENOMS[i].value <= value) idx = i;
  return idx;
}

export function healPlayer(p: Player, amount: number): void {
  if (!p.dead) p.hp = Math.min(p.maxHp, p.hp + amount);
}

/** hazard = slow damage from standing in something: it has its own timer and gives no moment of safety */
export function damagePlayer(w: World, p: Player, amount: number, hazard = false): boolean {
  if (p.dead || p.inSafeRoom || w.status !== 'playing') return false;
  if (hazard ? p.tickT > 0 || p.dashT > 0 : p.invuln > 0) return false;
  if (p.classId === 'jimmy' && p.withdrawal) amount *= JIMMY.withdrawalDamageTaken;
  amount = Math.max(1, Math.round(amount));
  p.hp -= amount;
  if (hazard) p.tickT = PLAYER.hurtInvuln; else p.invuln = PLAYER.hurtInvuln;
  p.hurtT = 0.25;
  if (p.classId === 'jimmy') p.buzz = Math.max(0, p.buzz - JIMMY.buzzLostPerHit); // getting hit kills the buzz
  w.events.push({ type: 'damage', x: p.x, y: p.y, amount, crit: false, jackpot: false, toPlayer: true });
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    p.menu = null;
    if (w.players.every((q) => q.dead)) { w.status = 'lost'; w.endT = 1.6; }
  }
  return true;
}

export function enemyDamageMult(e: Enemy): number {
  return (1 + (e.level - 1) * LEVEL_SCALING.damagePerLevel) * DIFFICULTY.enemyDamage;
}

/** A player's attack lands on an enemy. Works out jackpot hits (Kenny), applies damage, handles the kill. */
export function hurtEnemy(w: World, e: Enemy, baseDamage: number, by: Player | null, critBonus = 0): number {
  if (e.dead) return 0;
  // boss room enemies cannot be picked off from the doorway: the fight starts when you step inside
  if (e.bossRoom && !w.floor.bossAwake) return 0;
  if (e.state === 'morph') return 0;
  if (by && by.weakT > 0) baseDamage *= DEBUFFS.weakMult;
  if (by) baseDamage *= classDamageMult(by);
  if (e.stunT > 0) baseDamage *= PARRY.stunnedDamageTaken;
  const rng = rngOf(w);
  const jackpot = !!by && by.classId === 'kenny' && by.jackpotT > 0; // D14
  const crit = jackpot || rng.chance(PLAYER.baseCritChance + critBonus);
  const amount = Math.max(1, Math.round(baseDamage * (crit ? PLAYER.critMult : 1)));
  e.hp -= amount;
  e.hurtT = 0.12;
  e.angry = true;
  w.events.push({ type: 'damage', x: e.x, y: e.y - 30, amount, crit, jackpot, toPlayer: false });
  if (e.hp <= 0) killEnemy(w, e, by);
  return amount;
}

export function killEnemy(w: World, e: Enemy, by: Player | null): void {
  const rng = rngOf(w);
  const def = ENEMIES[e.type];
  e.dead = true;
  e.hp = 0;
  w.stats.kills++;
  w.events.push({ type: 'kill', x: e.x, y: e.y, enemy: e.type });

  if (by) {
    by.kills++;
    // D17 — a little health and a speed / fire-rate boost
    healPlayer(by, KILL_REWARD.heal);
    by.boostT = KILL_REWARD.boostTime;
    by.boostStacks = Math.min(KILL_REWARD.maxStacks, by.boostStacks + 1);
    // D14 — Kenny: every hit is a jackpot after a kill
    if (by.classId === 'kenny') by.jackpotT = KENNY.jackpotWindow;
    // D16 — Jimmy: every kill adds buzz (up to the floor's cap), feeds the craving and ends withdrawal
    if (by.classId === 'jimmy') {
      by.buzz = Math.min(Math.max(by.buzz, w.floor.enemyTotal), by.buzz + 1);
      by.cravingT = JIMMY.cravingTime;
      by.withdrawal = false;
    }
  }

  // Chips. The Pit Boss has chips: 0, so he drops none (D29).
  if (def.chips > 0) {
    const bonus = by ? effectiveStats(by.weapon).chipBonus : 0;
    dropChips(w, e.x, e.y, def.chips * (1 + (e.level - 1) * LEVEL_SCALING.chipsPerLevel) * (1 + bonus) * rng.range(0.7, 1.3));
  }
  if (!def.boss) {
    if (rng.chance(DROPS.ammoChance)) spawnPickup(w, 'ammo', e.x, e.y, 1);
    if (rng.chance(DROPS.healthChance)) spawnPickup(w, 'health', e.x, e.y, DROPS.healthAmount);
    if (def.miniBoss || rng.chance(DROPS.gearChance)) spawnPickup(w, 'gear', e.x, e.y, 0, rollGear(newId(w), rng, luck(w, def.miniBoss ? DROPS.miniBossLuck : 1)), 60);
  } else {
    // a boss leaves a (lucky) weapon behind. D27-D29: the class a boss is the bane of gets extra loot from it.
    const bane = !!by && !!def.bane && CLASSES[by.classId]?.bane === e.type;
    spawnPickup(w, 'gear', e.x, e.y, 0, rollGear(newId(w), rng, luck(w, bane ? DROPS.baneLuck : DROPS.bossLuck)), 60);
    if (bane) {
      for (let i = 0; i < DROPS.baneExtraGuns; i++) spawnPickup(w, 'gear', e.x, e.y, 0, rollGear(newId(w), rng, luck(w, DROPS.baneLuck)), 110);
      w.events.push({ type: 'text', x: e.x, y: e.y - 80, text: 'BANE BONUS: extra loot!', color: 0x2ee6d6 });
    }
    // the Speed Dealer gives back part of what he took
    if (e.pot > 0) dropChips(w, e.x, e.y, e.pot * def.ai.potReturn, 260);
  }

  // D8 — kills fill the jackpot meter
  if (def.jackpot > 0) {
    w.jackpot.value += def.jackpot * (1 + (e.level - 1) * 0.2);
    if (w.jackpot.value >= w.jackpot.target) payJackpot(w, by ? by.x : e.x, by ? by.y : e.y);
  }

  if (e.type === 'groom') {
    for (const o of w.enemies) if (o.type === 'bachelor' && !o.dead) o.angry = true;
    w.events.push({ type: 'text', x: e.x, y: e.y - 50, text: 'THE WEDDING IS OFF!', color: 0xffffff });
  }
  if (def.boss) {
    w.projectiles = w.projectiles.filter((q) => q.fromPlayer);
    w.shockwaves.length = 0;
    w.zones.length = 0;
    w.beams.length = 0;
  }
  // The boss room is cleared when everything that belongs to it is beaten: that unlocks the elevator.
  if (e.bossRoom && !w.enemies.some((o) => o.bossRoom && !o.dead)) {
    completeObjective(w);
    // the doorway opens again
    for (const i of w.floor.gate) w.floor.tiles[i] = T_BOSS;
    w.floor.gateClosed = false;
    w.events.push({ type: 'bossRoomCleared' });
  }
}

export function completeObjective(w: World): void {
  if (w.floor.objectiveDone) return;
  w.floor.objectiveDone = true;
  elevatorOf(w.floor).open = true;
  w.events.push({ type: 'sound', name: 'elevator' });
}

export function payJackpot(w: World, x: number, y: number): void {
  const rng = rngOf(w);
  const chips = JACKPOT.chipPayout + JACKPOT.chipPayoutPerFloor * w.floorIndex;
  w.jackpot.value = Math.max(0, w.jackpot.value - w.jackpot.target);
  w.jackpot.target = Math.round(w.jackpot.target * JACKPOT.targetGrowth);
  w.jackpot.count++;
  w.stats.jackpots++;
  dropChips(w, x, y, chips, 220);
  spawnPickup(w, 'gear', x, y, 0, rollGear(newId(w), rng, luck(w, JACKPOT.lootLuck)), 90);
  w.events.push({ type: 'jackpot', x, y, chips });
}
