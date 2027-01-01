// Shared game-rule helpers: movement against the map, damage, kills, drops, the jackpot meter.

import { BOSS_TUNE, CHIP_DENOMS, DEBUFFS, DIFFICULTY, DROPS, ECON, econ, ELITES, GUEST_TUNE, JACKPOT, JIMMY, KENNY, KILL_REWARD, LAP, PARRY, PLAYER, SLICK, TILE } from '../data/balance';
import { ARMOUR, BOSS_GRIT, BOSS_GRIT_FREE, BOSS_GRIT_WALL, BOSS_HIT_CAP, ENEMIES, hpScale, LEVEL_SCALING } from '../data/enemies';
import { SIDE_GAMES } from '../data/rooms';
import type { EffectiveStats } from '../data/weapons';
import { charmStats, charmTier, classBane, damageMult, gunStats, has, offerCharms } from './charms';
import { rollGear, rollPart, rollTier } from './gear';
import { elevatorOf, isSafeTile, tileAt, tileHeight } from './map';
import { Rng } from './rng';
import { T_BOSS, type Enemy, type Floor, type Gear, type Pick, type Pickup, type Player, type Projectile, type World, type Zone } from './types';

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

/** How much tougher the average guest is here than on floor 1 (used so healing does not run away with big damage numbers). */
export function foeScale(w: World): number {
  return hpScale(w.floor.def.level) * w.floor.def.hpMult;
}

/** Which trip up the tower this is (0 = the first). */
export const lapOf = (w: World): number => Math.floor(w.floorIndex / LAP);
export const say = (w: World, who: string, text: string) => w.events.push({ type: 'say', who, text });
export const hint = (w: World, id: string) => w.events.push({ type: 'hint', id });

/** Slick soaks something up into his count. */
export function addCount(p: Player, n: number): void {
  p.count = Math.min(SLICK.maxCount, p.count + n);
  p.focusGot += n;
}

/** The player's parry caught something. */
export function parrySuccess(w: World, p: Player, melee: boolean): void {
  if (p.classId === 'slick') addCount(p, SLICK.meleeCount); // Focus stays up: a blocked melee hit or shockwave just adds to the count
  else p.parryCd = 0;
  const fresh = p.parryFlash < 0.15; // catching a whole volley is one parry as far as the Disco Ball cares
  p.parryFlash = 0.3;
  p.invuln = Math.max(p.invuln, PARRY.successInvuln);
  w.stats.parries++;
  if (has(p, 'pokerface')) p.pokerT = 5;
  const disco = has(p, 'discoball');
  if (disco && fresh) {
    const st = gunStats(p), n = 6 + disco * 4;
    for (let i = 0; i < n; i++) shard(w, p, p.x, p.y, (i / n) * Math.PI * 2, st.damage * st.pellets * 1.1);
  }
  w.events.push({ type: 'parry', x: p.x, y: p.y, melee });
}

/** A little glittery shot made by an effect. It never sets off more effects. */
export function shard(w: World, p: Player, x: number, y: number, a: number, damage: number): void {
  spawnProjectile(w, { kind: 'glitter', fromPlayer: true, ownerId: p.id, x, y, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, damage, radius: 6, life: 0.45, proc: true });
}

/** A blast: hurts every enemy within r. */
export function explodeAt(w: World, x: number, y: number, r: number, damage: number, by: Player | null, fx?: EffectiveStats): void {
  w.events.push({ type: 'explosion', x, y, r });
  for (const e of w.enemies) {
    if (e.dead || untouchable(e)) continue;
    const d = dist(x, y, e.x, e.y);
    if (d > r + enemyRadius(e)) continue;
    const dealt = hurtEnemy(w, e, damage, by, fx?.critBonus ?? 0, fx?.critDamage ?? 0);
    if (fx && by) hitEffects(w, e, by, fx, dealt, true);
    if (!ENEMIES[e.type].boss && !ENEMIES[e.type].prop && d > 1) { e.kx += ((e.x - x) / d) * 120; e.ky += ((e.y - y) / d) * 120; }
  }
  breakThings(w, x, y, r, by);
}

// ---------------------------------------------------------------- things you can break

/** Smash any souvenirs, snow globes and gold piles inside a circle. Returns true if it hit something solid. */
export function breakThings(w: World, x: number, y: number, r: number, by: Player | null): boolean {
  let any = false;
  for (const q of w.floor.props) {
    if (!q.hp || q.hp <= 0 || dist(x, y, q.x, q.y) > r + 24) continue;
    any = true;
    q.hp--;
    if (q.hp > 0) { if (q.kind === 'gold') dropChips(w, q.x, q.y + 30, 6 * econ(w.floorIndex), 160); continue; }
    q.used = true;
    const ti = Math.floor(q.x / TILE) + Math.floor(q.y / TILE) * w.floor.w;
    w.floor.tiles[ti] = 0;
    w.events.push({ type: 'broke', x: q.x, y: q.y, look: q.kind });
    if (q.kind === 'gold') dropChips(w, q.x, q.y, 45 * econ(w.floorIndex), 200);
    else if (q.kind === 'globe') {
      // everybody nearby freezes solid
      for (const e of w.enemies) if (!e.dead && dist(e.x, e.y, q.x, q.y) < 190) { e.frozenT = ENEMIES[e.type].boss ? 0.8 : 3; e.chill = 0; }
      w.events.push({ type: 'text', x: q.x, y: q.y - 40, text: 'LET IT SNOW', color: 0x9ae8ff });
    } else {
      const rng = rngOf(w), fee = Math.round(4 * econ(w.floorIndex));
      if (by && by.chips >= fee) { by.chips -= fee; w.events.push({ type: 'text', x: q.x, y: q.y - 40, text: `YOU BROKE IT, YOU BOUGHT IT  -${fee}`, color: 0xff8a8a }); }
      const roll = rng.next();
      if (roll < 0.3) dropChips(w, q.x, q.y, 14 * econ(w.floorIndex));
      else if (roll < 0.42) spawnPickup(w, 'health', q.x, q.y, DROPS.healthAmount);
      else if (roll < 0.55) spawnPickup(w, 'ammo', q.x, q.y, 1);
    }
  }
  return any;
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
    chipValue: 0, chipIdx: 0, charged: false, homing: 0, explode: 0, knockback: 0, effect: '', unblockable: false, parried: false, hit: [], dead: false,
    age: 0, wave: 0, rehit: 0, rehitT: 0, grow: 0, boomerang: false, back: false, maxLife: 0, bounced: false, proc: false, wait: 0, ...o,
  };
  p.maxLife = p.life;
  w.projectiles.push(p);
  return p;
}

export function spawnPickup(w: World, kind: Pickup['kind'], x: number, y: number, value: number, gear?: Gear, burst = 120): Pickup {
  const rng = rngOf(w);
  const a = rng.range(0, Math.PI * 2), s = rng.range(0.3, 1) * burst;
  // never inside a pillar or a table: slide out to the nearest open floor
  const shut = (px: number, py: number) => blocked(w.floor, px, py, 12, 0, false);
  if (shut(x, y)) look: for (let d = 16; d <= 160; d += 16) for (let k = 0; k < 12; k++) {
    const nx = x + Math.cos((k * Math.PI) / 6) * d, ny = y + Math.sin((k * Math.PI) / 6) * d;
    if (!shut(nx, ny)) { x = nx; y = ny; break look; }
  }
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
  if (!p.dead) p.hp = Math.min(p.maxHp, p.hp + amount * charmStats(p).healing);
}

/** hazard = slow damage from standing in something: it has its own timer and gives no moment of safety */
export function damagePlayer(w: World, p: Player, amount: number, hazard = false): boolean {
  if (p.dead || p.inSafeRoom || w.status !== 'playing') return false;
  if (hazard ? p.tickT > 0 || p.dashT > 0 : p.invuln > 0) return false;
  if (p.classId === 'jimmy' && p.withdrawal) amount *= JIMMY.withdrawalDamageTaken;
  if (w.floor.rule === 'glass') amount *= 1.4;
  amount = Math.max(1, Math.round(amount * charmStats(p).taken));
  p.hp -= amount;
  if (hazard) p.tickT = PLAYER.hurtInvuln; else p.invuln = PLAYER.hurtInvuln;
  p.hurtT = 0.25;
  if (p.classId === 'jimmy') p.buzz = Math.max(0, p.buzz - JIMMY.buzzLostPerHit); // getting hit kills the buzz
  w.events.push({ type: 'damage', x: p.x, y: p.y, amount, crit: false, jackpot: false, toPlayer: true });
  if (p.hp <= 0 && w.floor.coaster) p.hp = 1; // nobody dies on the ride. Insurance reasons
  if (p.hp <= 0 && has(p, 'insurance')) {
    p.charms.insurance--; if (!p.charms.insurance) delete p.charms.insurance;
    p.charmVer++;
    p.hp = Math.round(p.maxHp * 0.6); p.invuln = 2.5;
    w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: 'CLAIM APPROVED', color: 0x9aff6a });
    w.events.push({ type: 'sound', name: 'feature' });
  }
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    p.menu = null;
    if (w.players.every((q) => q.dead)) { w.status = 'lost'; w.endT = 1.8; }
  } else if (p.hp < p.maxHp * 0.35) hint(w, 'low');
  return true;
}

export function enemyDamageMult(w: World, e: Enemy): number {
  return (1 + (e.level - 1) * LEVEL_SCALING.damagePerLevel + Math.max(0, e.level - 4) ** 2 * LEVEL_SCALING.lateDamage) * w.floor.def.damageMult * DIFFICULTY.enemyDamage * (ENEMIES[e.type].boss ? BOSS_TUNE.damage : GUEST_TUNE.damage * (GUEST_TUNE.early[w.floorIndex] ?? 1));
}

/** Things a shot passes straight over (a shark under the carpet, a ride cutout that already fell). */
export const untouchable = (e: Enemy): boolean => e.state === 'swim' || e.state === 'under';

/**
 * Bosses are armoured until you work out their trick. Returns what a hit is multiplied by:
 * well under 1 = armoured, above 1 = wide open.
 */
export function armour(w: World, e: Enemy): number {
  const alive = (type: string) => w.enemies.some((o) => o.type === type && !o.dead && o.bossRoom);
  switch (e.type) {
    case 'groom': return alive('bachelor') ? 0.35 : 1;
    case 'clawdia': return e.open > 0 ? 1.3 : ARMOUR;
    case 'deeptissue': return e.open > 0 ? 1.3 : ARMOUR + 0.08;
    case 'anita': return e.open > 0 || e.stunT > 0 ? 1.3 : ARMOUR + 0.05;
    case 'bigpharma': return alive('dripbag') ? 0.25 : 1;
    case 'vanisho': return e.state === 'shell' ? 0.05 : 1;
    case 'bigcasino': return e.phase === 1 && alive('riot') ? 0.3 : e.phase === 3 ? (e.open > 0 ? 2 : 0.35) : 1;
    case 'bandit': return e.state === 'pull' ? 2 : e.stunT > 0 ? 1.4 : 0.4;
    default: return 1;
  }
}

/** A player's attack lands on an enemy. Works out jackpot hits (Kenny), applies damage, handles the kill. Returns the damage done. */
export function hurtEnemy(w: World, e: Enemy, baseDamage: number, by: Player | null, critBonus = 0, critDamage = 0, quiet = false): number {
  if (e.dead || untouchable(e)) return 0;
  // boss room enemies cannot be picked off from the doorway: the fight starts when you step inside
  if (e.bossRoom && !w.floor.bossAwake) return 0;
  if (e.state === 'morph') return 0;
  e.angry = true;
  if (e.shield > 0 && !quiet) {
    // a rubber ring or an insurance policy: the first few hits do nothing, however big
    e.shield--; e.hurtT = 0.1;
    w.events.push({ type: 'text', x: e.x, y: e.y - 44, text: e.shield > 0 ? 'boing' : e.type === 'bather' ? 'POP!' : 'CLAIM DENIED', color: e.shield > 0 ? 0xc8c8d8 : 0xffe14a });
    w.events.push({ type: 'sound', name: e.shield > 0 ? 'boing' : 'cork' });
    if (e.shield === 0) e.stunT = Math.max(e.stunT, 0.7);
    return 0;
  }
  const arm = armour(w, e);
  if (by && by.weakT > 0) baseDamage *= DEBUFFS.weakMult;
  if (by) { baseDamage *= damageMult(by, w.floorIndex); by.seenT = 0; }
  if (e.stunT > 0 || e.frozenT > 0) baseDamage *= PARRY.stunnedDamageTaken;
  if (e.markT > 0) baseDamage *= 1 + e.markAmt;
  const rng = rngOf(w);
  const jackpot = !!by && !quiet && by.classId === 'kenny' && by.jackpotT > 0; // D14
  const crit = jackpot || (!quiet && rng.chance(PLAYER.baseCritChance + critBonus));
  if (crit) baseDamage *= PLAYER.critMult + critDamage;
  if (ENEMIES[e.type].boss) { const x = e.recent / (e.maxHp * BOSS_GRIT); if (x > BOSS_GRIT_FREE) baseDamage /= Math.exp((x - BOSS_GRIT_FREE) * BOSS_GRIT_WALL); baseDamage = Math.min(baseDamage, e.maxHp * BOSS_HIT_CAP); }
  // challenge rooms: nobody in there melts, however silly the gun
  if (e.room >= 0) { const G = SIDE_GAMES.grit; baseDamage = Math.min(baseDamage, e.maxHp * (e.elite === 'champ' ? G.champ : e.elite ? G.elite : G.guest) - e.recent); }
  const amount = Math.max(1, Math.round(baseDamage * arm));
  e.recent += amount;
  e.hp -= amount;
  e.hurtT = 0.12;
  w.events.push({ type: 'damage', x: e.x, y: e.y - 30, amount, crit, jackpot, toPlayer: false, weak: arm < 0.9, open: arm > 1.2 });
  // the Bandit jams if he is hurt enough while pulling his own arm
  if (e.type === 'bandit' && e.state === 'pull') e.pot += amount;
  if (e.type === 'vanisho' && e.state === 'guess') { e.state = 'found'; e.stateT = 0; }
  if (e.hp <= 0) killEnemy(w, e, by, amount);
  return amount;
}

/** Everything a landed shot sets off besides its damage: gun parts first, then charms. */
export function hitEffects(w: World, e: Enemy, p: Player, fx: EffectiveStats, dealt: number, blast = false): void {
  const rng = rngOf(w);
  const def = ENEMIES[e.type];
  if (dealt <= 0) return;
  const scale = foeScale(w);
  if (fx.vampire > 0) healPlayer(p, Math.min(4, (dealt * fx.vampire) / scale));
  const burnOdds = has(p, 'sauce') ? 1 - Math.pow(0.91, has(p, 'sauce')) : 0;
  if (fx.burn > 0 || rng.chance(burnOdds)) { e.burnT = 2.5; e.burnDps = Math.max(e.burnDps, (dealt * (fx.burn || 0.5)) / 1.4); e.burnBy = p.id; }
  const chillOdds = has(p, 'ice') ? 1 - Math.pow(0.88, has(p, 'ice')) : 0;
  if (fx.chill > 0) addChill(w, e, fx.chill);
  if (rng.chance(chillOdds)) addChill(w, e, 0.4);
  if (fx.mark > 0) { e.markT = 4; e.markAmt = Math.max(e.markAmt, fx.mark); }
  if (fx.streak > 0) { p.streak = Math.min(10, p.streak + 1); p.streakT = 1.6; }
  if (fx.shock > 0 && rng.chance(0.4)) zap(w, e, p, dealt * 0.4, Math.floor(1 + fx.shock / 0.16));
  if (rng.chance(has(p, 'socks') ? 1 - Math.pow(0.86, has(p, 'socks')) : 0)) zap(w, e, p, dealt * 0.6, 3);
  if (!def.prop && e.type !== 'pitboss') {
    const tip = 1 - Math.pow(0.94, has(p, 'tips')) * (1 - fx.chipShot * 0.5);
    if (rng.chance(Math.min(0.5, tip))) spawnPickup(w, 'chips', e.x, e.y, Math.max(1, Math.round(1.6 * econ(w.floorIndex))), undefined, 170);
  }
  if (!blast && has(p, 'cigar') && rng.chance(1 - Math.pow(0.91, has(p, 'cigar')))) explodeAt(w, e.x, e.y, 74, dealt * 1.1 / Math.max(0.2, damageMult(p, w.floorIndex)), p);
}

export function addChill(w: World, e: Enemy, amount: number): void {
  if (e.frozenT > 0 || ENEMIES[e.type].prop) return;
  e.chill += amount * (ENEMIES[e.type].boss ? 0.3 : 1);
  if (e.chill < 1) return;
  e.chill = 0;
  e.frozenT = ENEMIES[e.type].boss ? 0.7 : 1.7;
  w.events.push({ type: 'text', x: e.x, y: e.y - 44, text: 'FROZEN', color: 0x9ae8ff });
}

/** Lightning that jumps from one enemy to the next. */
function zap(w: World, from: Enemy, p: Player, damage: number, jumps: number): void {
  if (from.zapT > 0) return;
  from.zapT = 0.15;
  const done = new Set<number>([from.id]);
  let at = from;
  damage /= Math.max(0.2, damageMult(p, w.floorIndex));
  for (let i = 0; i < jumps; i++) {
    let next: Enemy | null = null, bd = 210;
    for (const e of w.enemies) { const d = dist(at.x, at.y, e.x, e.y); if (!e.dead && !done.has(e.id) && !untouchable(e) && d < bd && !(e.bossRoom && !w.floor.bossAwake)) { bd = d; next = e; } }
    if (!next) return;
    w.events.push({ type: 'chain', x1: at.x, y1: at.y, x2: next.x, y2: next.y });
    done.add(next.id); next.zapT = 0.15;
    hurtEnemy(w, next, damage, p, 0, 0);
    at = next;
  }
}

export function killEnemy(w: World, e: Enemy, by: Player | null, blow = 0): void {
  if (e.dead) return;
  const rng = rngOf(w), f = w.floor;
  const def = ENEMIES[e.type];
  e.dead = true;
  e.hp = 0;
  w.events.push({ type: 'kill', x: e.x, y: e.y, enemy: e.type });
  e.state = 'beaten';
  if (def.prop) { onPropBroken(w, e); return; }
  w.stats.kills++;

  if (by) {
    by.kills++;
    // D17 — a little health and a speed / fire-rate boost
    if (f.rule !== 'noheal' && !has(by, 'habit')) healPlayer(by, KILL_REWARD.heal + has(by, 'fries'));
    by.boostT = KILL_REWARD.boostTime;
    by.boostStacks = Math.min(KILL_REWARD.maxStacks, by.boostStacks + 1);
    // D14 — Kenny: every hit is a jackpot after a kill
    if (by.classId === 'kenny') by.jackpotT = KENNY.jackpotWindow;
    // D16 — Jimmy: every kill adds buzz (up to the floor's cap), feeds the craving and ends withdrawal
    if (by.classId === 'jimmy') {
      by.buzz = Math.min(Math.max(by.buzz, f.enemyTotal), by.buzz + 1);
      by.cravingT = JIMMY.cravingTime;
      by.withdrawal = false;
    }
    const st = gunStats(by);
    if (st.refill > 0) by.mag = Math.min(st.magSize, by.mag + Math.max(1, Math.round(st.magSize * st.refill)));
    if (st.glitter > 0) { const n = Math.round(4 + (st.glitter / 0.55) * 1.5), a0 = rng.range(0, 6.28); for (let i = 0; i < n; i++) shard(w, by, e.x, e.y, a0 + (i / n) * Math.PI * 2, st.damage * st.pellets * 0.6); }
    if (has(by, 'goldtooth') && blow > 0) explodeAt(w, e.x, e.y, 100, (blow * 0.4 * has(by, 'goldtooth')) / Math.max(0.2, damageMult(by, w.floorIndex)), by);
  }

  const elite = ELITES[e.elite];
  // Chips. Bosses pay a flat sum; the Pit Boss drops none (D29).
  if (def.chips > 0) {
    const bonus = by ? (1 + gunStats(by).chipBonus) * charmStats(by).chips * (by.lit ? 2 : 1) : 1;
    dropChips(w, e.x, e.y, def.chips * ECON.dropScale * econ(w.floorIndex) * bonus * (elite?.chips ?? 1) * rng.range(0.75, 1.25));
  }
  if (e.pot > 0 && e.type === 'loanshark') { dropChips(w, e.x, e.y, e.pot * 2, 220); w.events.push({ type: 'text', x: e.x, y: e.y - 60, text: 'PAID BACK DOUBLE', color: 0xffd23e }); }
  if (e.card) { const r = w.floor.sideRooms.find((q) => q.id === e.room); if (r?.state === 'active') { r.sum += e.card; w.events.push({ type: 'text', x: e.x, y: e.y - 60, text: `+${e.card}  =  ${r.sum}`, color: r.sum > 21 ? 0xff5a5a : 0xffd23e }); } }
  if (elite && e.elite === 'explosive') zoneAt(w, e.x, e.y, 82, 0.6, 16 * enemyDamageMult(w, e), { look: 'bomb', hitsEnemies: true });
  if (e.type === 'capsule') for (let i = 0; i < def.ai.burst; i++) { const a = (i / def.ai.burst) * Math.PI * 2; spawnProjectile(w, { kind: 'pill', x: e.x, y: e.y, vx: Math.cos(a) * def.ai.burstSpeed, vy: Math.sin(a) * def.ai.burstSpeed, damage: def.ai.burstDamage * enemyDamageMult(w, e), radius: 6, life: 2.4 }); }

  if (!def.boss) {
    if (rng.chance(DROPS.ammoChance)) spawnPickup(w, 'ammo', e.x, e.y, 1);
    if (rng.chance(DROPS.healthChance)) spawnPickup(w, 'health', e.x, e.y, DROPS.healthAmount);
    if (rng.chance(DROPS.gearChance)) spawnPickup(w, 'gear', e.x, e.y, 0, rollGear(newId(w), rng, rollTier(rng, w.floorIndex)), 60);
  } else bossLoot(w, e, by);

  // D8 — kills fill the jackpot meter
  if (def.jackpot > 0) {
    w.jackpot.value += def.jackpot * (elite ? 2 : 1);
    if (w.jackpot.value >= w.jackpot.target) payJackpot(w, by ? by.x : e.x, by ? by.y : e.y);
  }

  if (def.boss) {
    w.projectiles = w.projectiles.filter((q) => q.fromPlayer);
    w.shockwaves.length = 0; w.zones.length = 0; w.beams.length = 0;
    f.roulette = null;
    // the party is over: everybody he brought with him leaves
    if (e.bossRoom) for (const o of w.enemies) if (o.bossRoom && !o.dead) { o.dead = true; w.events.push({ type: 'kill', x: o.x, y: o.y, enemy: 'poof' }); }
  }
  // The boss room is cleared when everything that belongs to it is beaten: that unlocks the elevator.
  if (e.bossRoom && !w.enemies.some((o) => o.bossRoom && !o.dead)) {
    completeObjective(w);
    // the doorway opens again
    for (const i of f.gate) f.tiles[i] = T_BOSS;
    f.gateClosed = false;
    w.events.push({ type: 'bossRoomCleared' });
    if (e.type === 'bigcasino') { w.beaten++; w.events.push({ type: 'ending' }); }
  }
}

function onPropBroken(w: World, e: Enemy): void {
  const ai = ENEMIES[e.type].ai;
  if (e.type === 'decoy') {
    // wrong one! Doves everywhere
    const m = enemyDamageMult(w, e);
    for (let i = 0; i < ai.doves; i++) { const a = (i / ai.doves) * Math.PI * 2 + e.seed; spawnProjectile(w, { kind: 'dove', x: e.x, y: e.y, vx: Math.cos(a) * ai.doveSpeed, vy: Math.sin(a) * ai.doveSpeed, damage: ai.doveDamage * m, radius: 7, life: 3, homing: 0.5 }); }
    w.events.push({ type: 'text', x: e.x, y: e.y - 60, text: 'WRONG ONE!', color: 0xc08cff });
  } else if (e.type === 'dripbag') {
    w.events.push({ type: 'text', x: e.x, y: e.y - 50, text: 'DRIP BAG DOWN', color: 0x9aff6a });
    w.events.push({ type: 'sound', name: 'splash' });
  }
}

/** Bosses: a crate to open (pick one of three), a gun, and money. The class a boss is the bane of gets a second crate (D27-D29). */
function bossLoot(w: World, e: Enemy, by: Player | null): void {
  const rng = rngOf(w), sup = e.type === 'bandit';
  spawnPrize(w, e.x, e.y, bossPick(w, sup ? 1.6 : 0.7, sup ? 'THE BANDIT PAYS OUT' : 'BOSS PRIZE'));
  if (sup) {
    spawnPrize(w, e.x + 50, e.y, bossPick(w, 1.6, 'THE BANDIT PAYS OUT, AGAIN'));
    spawnPickup(w, 'gear', e.x, e.y, 0, rollGear(newId(w), rng, Math.min(8, rollTier(rng, w.floorIndex, 2.6))), 90);
    dropChips(w, e.x, e.y, 900 * econ(w.floorIndex), 340);
  } else if (e.type !== 'pitboss') dropChips(w, e.x, e.y, DROPS.bossChips * econ(w.floorIndex) * (by ? charmStats(by).chips : 1), 260);
  if (by && classBane(by) === e.type) {
    spawnPrize(w, e.x - 50, e.y, bossPick(w, 1.2, 'BANE BONUS'));
    w.events.push({ type: 'text', x: e.x, y: e.y - 80, text: 'BANE BONUS: extra loot!', color: 0x2ee6d6 });
  }
  // the Speed Dealer gives back part of what he took
  if (e.type === 'speeddealer' && e.pot > 0) dropChips(w, e.x, e.y, e.pot * ENEMIES.speeddealer.ai.potReturn, 260);
}

export function charmPick(w: World, title: string, tier: number, pool: 'normal' | 'curse' | 'ride' = 'normal'): Pick {
  return { title, options: offerCharms(rngOf(w), tier, pool).map((id) => ({ kind: 'charm', id })), chips: Math.round(25 * tier * econ(w.floorIndex)) };
}
/** A mixed crate: a charm, a gun and a loose part, all of the same quality. You choose what kind of help you want. */
export function bossPick(w: World, bonus: number, title: string): Pick {
  const rng = rngOf(w), i = w.floorIndex;
  const tier = Math.max(2, charmTier(rng, i, bonus));
  const slot = rng.int(0, 3), r = rollTier(rng, i, bonus + 0.8);
  return {
    title, chips: Math.round(80 * econ(i)),
    options: [
      { kind: 'charm', id: offerCharms(rng, tier)[0] },
      { kind: 'gun', gear: rollGear(newId(w), rng, rollTier(rng, i, bonus), w.players.flatMap((p) => [p.weapon.baseId, p.stash?.baseId ?? ''])) },
      { kind: 'part', slot, part: rollPart(rng, slot, r) },
    ],
  };
}
export function spawnPrize(w: World, x: number, y: number, pick: Pick): void {
  const pk = spawnPickup(w, 'prize', x, y, 0, undefined, 40);
  pk.pick = pick;
  hint(w, 'prize');
}

export function zoneAt(w: World, x: number, y: number, r: number, delay: number, damage: number, o: Partial<Zone> = {}): Zone {
  const z: Zone = { id: newId(w), x, y, r, delay, damage, life: 0, tick: 0, effect: '', effectTime: 0, look: 'blast', dead: false, from: delay, ...o };
  w.zones.push(z);
  return z;
}

export function completeObjective(w: World): void {
  if (w.floor.objectiveDone) return;
  w.floor.objectiveDone = true;
  elevatorOf(w.floor).open = true;
  w.events.push({ type: 'sound', name: 'elevator' });
}

export function payJackpot(w: World, x: number, y: number): void {
  const chips = Math.round(JACKPOT.chipPayout * econ(w.floorIndex));
  w.jackpot.value = Math.max(0, w.jackpot.value - w.jackpot.target);
  w.jackpot.target = Math.round(w.jackpot.target * JACKPOT.targetGrowth);
  w.jackpot.count++;
  w.stats.jackpots++;
  dropChips(w, x, y, chips, 220);
  spawnPrize(w, x, y - 30, charmPick(w, 'JACKPOT PRIZE', charmTier(rngOf(w), w.floorIndex, 1)));
  w.events.push({ type: 'jackpot', x, y, chips });
}
