// Enemy and boss behaviour. Every type acts visibly differently (D12).
// All the numbers come from src/data/enemies.ts.

import { ENEMIES, LEVEL_SCALING } from '../data/enemies';
import { CHIP_THROW, DIFFICULTY, PARRY, POPULATION } from '../data/balance';
import { blocked, damagePlayer, dist, enemyDamageMult, enemyRadius, hurtEnemy, moveBody, nearestPlayer, newId, parrySuccess, rngOf, spawnProjectile } from './core';
import { effectiveStats } from './gear';
import { inBossRoom } from './map';
import { clearLine, dirHome, dirToPlayer, openLine } from './path';
import type { Enemy, Player, Projectile, World, Zone } from './types';

export function spawnEnemy(w: World, type: string, x: number, y: number, level: number): Enemy {
  const def = ENEMIES[type];
  const rng = rngOf(w);
  const hp = Math.round(def.hp * (1 + (level - 1) * LEVEL_SCALING.hpPerLevel) * DIFFICULTY.enemyHp);
  const e: Enemy = {
    id: newId(w), type, level, x, y, hp, maxHp: hp,
    state: type === 'security' ? 'guard' : 'idle', stateT: 0,
    cd: rng.range(0.5, 1.5), cd2: rng.range(3, 6),
    dirX: 0, dirY: 1, homeX: x, homeY: y, facing: 1, moving: false, hurtT: 0,
    buffT: type === 'pitboss' ? def.ai.randomCounterEvery : type === 'bigpharma' ? def.ai.blinkEvery : 0,
    stunT: 0, kx: 0, ky: 0, n: 0, a: 0, atk: 0, t2: 0, pot: 0,
    angry: false, seed: rng.next(), targetId: -1, phase: 1, bossRoom: false, dead: false,
  };
  w.enemies.push(e);
  return e;
}

function setState(e: Enemy, s: string) { e.state = s; e.stateT = 0; e.n = 0; }

function go(w: World, e: Enemy, tx: number, ty: number, speed: number, dt: number): boolean {
  const dx = tx - e.x, dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return false;
  return goDir(w, e, dx / d, dy / d, speed, dt);
}
/** Walk toward a player, going around walls and furniture when they are in the way. */
function chase(w: World, e: Enemy, p: Player, speed: number, dt: number): void {
  const v = dirToPlayer(w, e, p, ENEMIES[e.type].radius);
  goDir(w, e, v.x, v.y, speed, dt);
}
/** Returns false if it ran into something. */
function goDir(w: World, e: Enemy, nx: number, ny: number, speed: number, dt: number): boolean {
  const r = ENEMIES[e.type].radius;
  const ox = e.x, oy = e.y, step = speed * DIFFICULTY.enemySpeed * dt;
  moveBody(w.floor, e, nx * step, ny * step, r, 0, true);
  if (Math.abs(nx) > 0.2) e.facing = nx > 0 ? 1 : -1;
  e.moving = true;
  return Math.hypot(e.x - ox, e.y - oy) > step * 0.5;
}
function aimAt(e: Enemy, p: Player) {
  const d = dist(e.x, e.y, p.x, p.y) || 1;
  e.dirX = (p.x - e.x) / d; e.dirY = (p.y - e.y) / d;
  e.facing = e.dirX >= 0 ? 1 : -1;
}
const aimAngle = (e: Enemy) => Math.atan2(e.dirY, e.dirX);

/** Is there a clear straight line (no wall or furniture) between this enemy and the player? */
function sees(w: World, e: Enemy, p: Player): boolean {
  return clearLine(w.floor, e.x, e.y, p.x, p.y);
}

/**
 * A melee swing. A player who parries at the right moment takes nothing, stuns the attacker and hits back.
 * Returns true once the swing has landed or been parried.
 */
function strike(w: World, e: Enemy, range: number, damage: number, unblockable = false): boolean {
  for (const p of w.players) {
    if (p.dead || p.inSafeRoom || dist(e.x, e.y, p.x, p.y) >= range + 13) continue;
    if (!unblockable && p.parryT > 0) {
      const def = ENEMIES[e.type], st = effectiveStats(p.weapon);
      parrySuccess(w, p, true);
      setState(e, 'chase');
      e.cd = Math.max(e.cd, 0.8);
      e.stunT = def.boss || def.miniBoss ? PARRY.bossStunTime : PARRY.stunTime;
      hurtEnemy(w, e, st.damage * st.pellets * PARRY.counterWeaponMult, p);
      return true;
    }
    if (damagePlayer(w, p, damage)) return true;
  }
  return false;
}

// ------------------------------------------------------------------ shot patterns

type Shot = Partial<Projectile>;
function shoot(w: World, e: Enemy, kind: Projectile['kind'], angle: number, speed: number, damage: number, o: Shot = {}) {
  spawnProjectile(w, { kind, x: e.x, y: e.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, damage, radius: 6, life: 2.6, ...o });
}
function fan(w: World, e: Enemy, kind: Projectile['kind'], count: number, arc: number, speed: number, damage: number, base = aimAngle(e), o: Shot = {}) {
  for (let i = 0; i < count; i++) shoot(w, e, kind, count === 1 ? base : base - arc / 2 + (arc * i) / (count - 1), speed, damage, o);
}
function ring(w: World, e: Enemy, kind: Projectile['kind'], count: number, speed: number, damage: number, offset = 0, o: Shot = {}) {
  for (let i = 0; i < count; i++) shoot(w, e, kind, offset + (i / count) * Math.PI * 2, speed, damage, o);
}
function zone(w: World, x: number, y: number, r: number, delay: number, damage: number, o: Partial<Zone> = {}) {
  w.zones.push({ id: newId(w), x, y, r, delay, damage, life: 0, tick: 0, effect: '', effectTime: 0, look: 'blast', dead: false, ...o });
}
/** A random clear spot in the boss room, between min and max pixels from (x, y). */
function roomSpot(w: World, e: Enemy, x: number, y: number, min: number, max: number, needLine: boolean): { x: number; y: number } | null {
  const rng = rngOf(w), f = w.floor, r = ENEMIES[e.type].radius + 6;
  for (let i = 0; i < 16; i++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(min, max);
    const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d;
    if (f.bossRoom && !inBossRoom(f, sx, sy)) continue;
    if (blocked(f, sx, sy, r, 0, true)) continue;
    if (needLine && !clearLine(f, e.x, e.y, sx, sy)) continue;
    return { x: sx, y: sy };
  }
  return null;
}

// ------------------------------------------------------------------ one step for one enemy

export function stepEnemy(w: World, e: Enemy, dt: number): void {
  const def = ENEMIES[e.type];
  const ai = def.ai;
  e.hurtT -= dt; e.cd -= dt; e.cd2 -= dt; e.buffT -= dt; e.stateT += dt;
  e.moving = false;
  // being shoved back
  if (Math.abs(e.kx) + Math.abs(e.ky) > 1) {
    moveBody(w.floor, e, e.kx * dt, e.ky * dt, def.radius, 0, true);
    const fr = Math.pow(0.002, dt);
    e.kx *= fr; e.ky *= fr;
  }
  // stunned by a parry (or by charging into a wall): cannot act
  if (e.stunT > 0) { e.stunT -= dt; return; }
  const t = nearestPlayer(w, e.x, e.y);
  const d = t ? dist(e.x, e.y, t.x, t.y) : Infinity;
  const dmg = enemyDamageMult(e);
  const rng = rngOf(w);

  // Enemies do nothing until a player comes close (or attacks them). Boss-room enemies wait
  // for the fight to start (a player walking into the room).
  if (e.state === 'idle') {
    const noticed = e.bossRoom ? w.floor.bossAwake : !!t && d < POPULATION.aggroRange && (d < POPULATION.hearRange || openLine(w.floor, e.x, e.y, t.x, t.y));
    if ((e.angry && (!e.bossRoom || w.floor.bossAwake)) || noticed) {
      setState(e, 'chase');
      if (!e.bossRoom) for (const o of w.enemies) if (o.state === 'idle' && !o.dead && !o.bossRoom && dist(e.x, e.y, o.x, o.y) < POPULATION.alertRange) o.angry = true;
    } else {
      // mill about near where they were placed
      if (!def.boss && !e.bossRoom) {
        const a = e.seed * 6.283 + Math.floor(w.time / 3 + e.seed * 10) * 2.4;
        const hx = e.homeX + Math.cos(a) * POPULATION.wanderRadius, hy = e.homeY + Math.sin(a) * POPULATION.wanderRadius;
        if (dist(e.x, e.y, hx, hy) > 8) go(w, e, hx, hy, def.speed * 0.35, dt);
      }
      return;
    }
  }

  switch (e.type) {
    case 'old': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          if (t) {
            aimAt(e, t);
            if (e.level >= ai.tripleFromLevel) fan(w, e, 'coin', 3, ai.tripleArc, ai.coinSpeed, ai.coinDamage * dmg);
            else shoot(w, e, 'coin', aimAngle(e), ai.coinSpeed, ai.coinDamage * dmg);
            w.events.push({ type: 'sound', name: 'coin' });
          }
          e.cd = ai.cooldown;
          setState(e, 'chase');
        }
      } else if (t) {
        if (d > ai.range) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0 && sees(w, e, t)) { aimAt(e, t); setState(e, 'windup'); }
        else if (!sees(w, e, t)) chase(w, e, t, def.speed, dt);
        else if (d < ai.range * 0.45) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed * 0.7, dt);
      }
      break;
    }
    case 'drunk': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) setState(e, 'lunge');
      } else if (e.state === 'lunge') {
        goDir(w, e, e.dirX, e.dirY, ai.lungeSpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 4, ai.lungeDamage * dmg)) e.n = 1;
        if (e.state === 'lunge' && e.stateT >= ai.lungeTime) setState(e, 'dazed');
      } else if (e.state === 'dazed') {
        if (e.stateT >= ai.dazedTime) { setState(e, 'chase'); e.cd = 1.0; }
      } else if (t) {
        if (d < ai.lungeRange && e.cd <= 0 && sees(w, e, t)) { aimAt(e, t); setState(e, 'windup'); }
        else {
          // stagger: weave from side to side on the way in
          const v = dirToPlayer(w, e, t);
          const a = Math.atan2(v.y, v.x) + Math.sin(w.time * 2.3 + e.seed * 20) * ai.wobble;
          goDir(w, e, Math.cos(a), Math.sin(a), def.speed, dt);
        }
      }
      break;
    }
    case 'dealer': {
      if (e.state === 'windup') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.windup) {
          e.atk++;
          if (e.atk % 3 === 0) { setState(e, 'stream'); e.a = aimAngle(e); }
          else {
            fan(w, e, 'card', ai.fanCount, ai.fanArc, ai.cardSpeed, ai.cardDamage * dmg);
            w.events.push({ type: 'sound', name: 'card' });
            e.cd = ai.cooldown; setState(e, 'chase');
          }
        }
      } else if (e.state === 'stream') {
        // a long sweeping stream of cards
        while (e.n < ai.streamCount && e.stateT >= e.n * ai.streamGap) {
          const k = e.n / (ai.streamCount - 1) - 0.5;
          shoot(w, e, 'card', e.a + k * ai.streamSweep * (e.seed < 0.5 ? 1 : -1), ai.streamSpeed, ai.cardDamage * dmg);
          w.events.push({ type: 'sound', name: 'card' });
          e.n++;
        }
        if (e.n >= ai.streamCount) { e.cd = ai.cooldown * 1.2; setState(e, 'chase'); }
      } else if (t) {
        if (d > ai.range || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d < ai.range * 0.5) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
        else {
          // strafe around the player, switching direction now and then
          const side = Math.floor(w.time / 2.5 + e.seed * 7) % 2 ? 1 : -1;
          goDir(w, e, (-(t.y - e.y) / d) * side, ((t.x - e.x) / d) * side, def.speed * 0.8, dt);
        }
      }
      break;
    }
    case 'waitress': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          if (t) {
            // lobbed where the player is standing: it lands a moment later
            zone(w, t.x, t.y, ai.splashRadius, ai.lobDelay, ai.splashDamage * dmg, { life: ai.puddleTime, tick: ai.puddleTick * dmg, effect: 'slow', effectTime: 0.5, look: 'puddle' });
            w.events.push({ type: 'sound', name: 'lob' });
          }
          e.cd = ai.cooldown; setState(e, 'chase');
        }
      } else if (t) {
        // she lobs over tables, but not over walls
        if (d > ai.range + 60 || !openLine(w.floor, e.x, e.y, t.x, t.y)) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0) setState(e, 'windup');
        else if (d < 150) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
        else {
          const side = e.seed < 0.5 ? 1 : -1;
          goDir(w, e, (-(t.y - e.y) / d) * side, ((t.x - e.x) / d) * side, def.speed, dt);
        }
      }
      break;
    }
    case 'highroller': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) setState(e, 'rings');
      } else if (e.state === 'rings') {
        while (e.n < ai.ringWaves && e.stateT >= e.n * ai.ringGap) {
          ring(w, e, 'chip', ai.ringCount, ai.ringSpeed, ai.ringDamage * dmg, e.seed * 6 + (e.n % 2) * (Math.PI / ai.ringCount), { chipIdx: 3, life: 3 });
          w.events.push({ type: 'sound', name: 'dice' });
          e.n++;
        }
        if (e.n >= ai.ringWaves) { e.cd = ai.cooldown; setState(e, 'chase'); }
      } else if (t) {
        if (d < ai.range && e.cd <= 0 && sees(w, e, t)) setState(e, 'windup');
        else if (d > 180 || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
      }
      break;
    }
    case 'bachelor': {
      const speed = def.speed * (e.buffT > 0 ? ai.rallySpeed : 1) * (e.angry && !groomAlive(w) ? ai.avengeSpeed : 1);
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          strike(w, e, ai.punchRange + 10, ai.punchDamage * dmg);
          if (e.state === 'windup') { e.cd = ai.cooldown; setState(e, 'chase'); }
        }
      } else if (t) {
        if (d < ai.punchRange + 13 && e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > 80) {
          // circle in as a pack rather than a straight line
          const a = e.seed * Math.PI * 2 + w.time * 0.9;
          const v = dirToPlayer(w, e, t);
          // straight line of sight: swing wide around the target; otherwise just follow the path
          if (Math.abs(v.x * (t.y - e.y) - v.y * (t.x - e.x)) < 1) go(w, e, t.x + Math.cos(a) * 50, t.y + Math.sin(a) * 50, speed, dt);
          else goDir(w, e, v.x, v.y, speed, dt);
        } else if (d > ai.punchRange) chase(w, e, t, speed, dt);
      }
      break;
    }
    case 'security': {
      const homeD = dist(e.x, e.y, e.homeX, e.homeY);
      if (e.state === 'guard') {
        e.facing = e.homeX < w.floor.w * 24 ? 1 : -1;
        if (t && (d < ai.aggroRange || (e.angry && d < ai.leash))) {
          setState(e, 'chase');
          w.events.push({ type: 'text', x: e.x, y: e.y - 56, text: 'HEY!', color: 0xff5a5a });
        }
        e.angry = false;
      } else if (e.state === 'return') {
        e.hp = Math.min(e.maxHp, e.hp + ai.regen * dt);
        if (homeD < 6) setState(e, 'guard');
        else { const v = dirHome(w, e, def.radius); goDir(w, e, v.x, v.y, def.speed, dt); }
        if (t && e.angry && dist(t.x, t.y, e.homeX, e.homeY) < ai.leash * 0.8) setState(e, 'chase');
        e.angry = false;
      } else if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          strike(w, e, ai.batonRange + 12, ai.batonDamage * dmg);
          if (e.state === 'windup') { e.cd = ai.cooldown; setState(e, 'chase'); }
        }
      } else {
        // chase
        if (!t || (!e.hunt && homeD > ai.leash)) { setState(e, 'return'); e.angry = false; }
        else if (d < ai.batonRange + 13 && e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > ai.batonRange) chase(w, e, t, def.speed, dt);
      }
      break;
    }

    // ---------------------------------------------------------------- THE GROOM
    case 'groom': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) {
        e.phase = 2;
        w.events.push({ type: 'text', x: e.x, y: e.y - 70, text: 'OPEN BAR!!', color: 0xffe14a });
      }
      const after = () => { e.cd = e.phase === 2 ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      if (e.state === 'windup') {
        if (e.stateT >= ai.sprayWindup) {
          fan(w, e, 'champagne', ai.sprayCount + (e.phase === 2 ? 2 : 0), ai.sprayArc, ai.spraySpeed, ai.sprayDamage * dmg);
          w.events.push({ type: 'sound', name: 'spray' });
          after();
        }
      } else if (e.state === 'corkWind') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.corkWindup) {
          fan(w, e, 'cork', ai.corkCount, ai.corkArc, ai.corkSpeed, ai.corkDamage * dmg, aimAngle(e), { bounces: ai.corkBounces, life: 3.4, radius: 7 });
          w.events.push({ type: 'sound', name: 'cork' });
          after();
        }
      } else if (e.state === 'spinWind') {
        if (e.stateT >= ai.spinWindup) { setState(e, 'spin'); e.a = rng.range(0, 6.28); }
      } else if (e.state === 'spin') {
        // spins on the spot spraying champagne in a spiral
        while (e.stateT >= e.n * ai.spinGap && e.n * ai.spinGap < ai.spinTime) {
          for (let k = 0; k < ai.spinArms; k++) shoot(w, e, 'champagne', e.a + (k / ai.spinArms) * Math.PI * 2, ai.spinSpeed, ai.spinDamage * dmg, { life: 3 });
          e.a += ai.spinTurn; e.n++;
          if (e.n % 4 === 0) w.events.push({ type: 'sound', name: 'spray' });
        }
        if (e.stateT >= ai.spinTime) after();
      } else if (t) {
        if (e.cd2 <= 0 && d < 700) {
          e.cd2 = ai.rallyCooldown;
          for (const o of w.enemies) if (o.type === 'bachelor' && !o.dead) o.buffT = ai.rallyTime;
          w.events.push({ type: 'text', x: e.x, y: e.y - 60, text: "LET'S GOOO!", color: 0xffe14a });
        }
        if (e.cd <= 0 && d < ai.sprayRange && sees(w, e, t)) {
          aimAt(e, t);
          const r = rng.next();
          e.atk++;
          setState(e, e.phase === 2 && e.atk % 3 === 0 ? 'spinWind' : r < 0.45 ? 'corkWind' : 'windup');
        } else if (d > 200) chase(w, e, t, def.speed, dt);
      }
      break;
    }

    // ---------------------------------------------------------------- THE SPEED DEALER (D28)
    case 'speeddealer': {
      // The longer the fight goes on, the faster he takes your chips.
      const f = w.floor;
      const rate = Math.min(ai.drainMax, ai.drainStart + ai.drainGrowth * f.fightT);
      e.t2 += rate * dt;
      if (e.t2 >= 1) {
        const whole = Math.floor(e.t2); e.t2 -= whole;
        for (const p of w.players) {
          if (p.dead || !inBossRoom(f, p.x, p.y)) continue;
          const take = Math.min(p.chips, whole);
          p.chips -= take; e.pot += take;
        }
      }
      if (t && Math.floor(f.fightT) !== Math.floor(f.fightT - dt)) w.events.push({ type: 'drain', x: t.x, y: t.y, amount: Math.round(rate) });

      if (e.phase === 1 && e.hp < e.maxHp * 0.4) {
        e.phase = 2;
        w.events.push({ type: 'text', x: e.x, y: e.y - 70, text: 'ALL IN.', color: 0xff3b3b });
      }
      const two = e.phase === 2;
      if (e.state === 'dart') {
        // zips to a new spot faster than you can track him
        const arrived = dist(e.x, e.y, e.homeX, e.homeY) < 14 || !go(w, e, e.homeX, e.homeY, ai.dartSpeed, dt) || e.stateT > 0.7;
        if (arrived) {
          if (t) {
            aimAt(e, t);
            fan(w, e, 'card', ai.fanCount, ai.fanArc, ai.cardSpeed, ai.cardDamage * dmg);
            if (two) fan(w, e, 'card', ai.fanCount - 1, ai.fanArc * 0.85, ai.cardSpeed * 0.72, ai.cardDamage * dmg);
            w.events.push({ type: 'sound', name: 'card' });
          }
          e.atk++;
          e.cd = two ? ai.phase2Pause : ai.dartPause;
          setState(e, 'chase');
        }
      } else if (e.state === 'slashWind') {
        if (e.stateT >= ai.slashWindup) setState(e, 'slash');
      } else if (e.state === 'slash') {
        // a blink-fast lunge straight through you: parry it and he is wide open
        goDir(w, e, e.dirX, e.dirY, ai.slashSpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 8, ai.slashDamage * dmg)) e.n = 1;
        if (e.state === 'slash' && e.stateT >= ai.slashTime) { e.atk++; e.cd = 0.35; setState(e, 'chase'); }
      } else if (e.state === 'shuffleWind') {
        if (e.stateT >= ai.shuffleWindup) { setState(e, 'shuffle'); e.a = rng.range(0, 6.28); }
      } else if (e.state === 'shuffle') {
        // deals the whole deck out in a spiral
        const arms = two ? 3 : 2;
        while (e.stateT >= e.n * ai.shuffleGap && e.n * ai.shuffleGap < ai.shuffleTime) {
          for (let k = 0; k < arms; k++) shoot(w, e, 'card', e.a + (k / arms) * Math.PI * 2, ai.shuffleSpeed, ai.shuffleDamage * dmg, { life: 3.2 });
          e.a += ai.shuffleTurn * (e.atk % 2 ? 1 : -1); e.n++;
          if (e.n % 3 === 0) w.events.push({ type: 'sound', name: 'card' });
        }
        if (e.stateT >= ai.shuffleTime) { e.atk++; e.cd = 0.6; setState(e, 'chase'); }
      } else if (t && e.cd <= 0) {
        if (e.atk % ai.shuffleEvery === ai.shuffleEvery - 1) setState(e, 'shuffleWind');
        else if (d < ai.slashRange && rng.chance(0.6)) { aimAt(e, t); setState(e, 'slashWind'); }
        else {
          const spot = roomSpot(w, e, t.x, t.y, ai.dartMin, ai.dartMax, true);
          if (spot) { e.homeX = spot.x; e.homeY = spot.y; setState(e, 'dart'); }
          else { aimAt(e, t); setState(e, 'slashWind'); }
        }
      }
      break;
    }

    // ---------------------------------------------------------------- BIG PHARMA (D27)
    case 'bigpharma': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5 && e.state !== 'morph') {
        // second phase: he overdoses on his own supply and becomes a giant with laser eyes
        setState(e, 'morph');
        w.projectiles = w.projectiles.filter((q) => q.fromPlayer);
        w.events.push({ type: 'text', x: e.x, y: e.y - 80, text: 'SIDE EFFECTS MAY INCLUDE...', color: 0x9aff6a });
        w.events.push({ type: 'sound', name: 'morph' });
      }
      const after = () => { e.atk++; e.cd = e.phase === 2 ? ai.phase2Cooldown : ai.castCooldown; setState(e, 'chase'); };
      if (e.state === 'morph') {
        if (e.stateT >= ai.morphTime) {
          e.phase = 2; e.cd = 0.8; e.atk = 0; setState(e, 'chase');
          w.events.push({ type: 'text', x: e.x, y: e.y - 120, text: '...LASER EYES.', color: 0xff3b3b });
          w.events.push({ type: 'shockwave', x: e.x, y: e.y });
        }
      } else if (e.state === 'blink') {
        // teleports across the room
        if (e.n === 0 && e.stateT >= ai.blinkTime / 2) {
          const spot = t ? roomSpot(w, e, t.x, t.y, 260, 420, false) : null;
          if (spot) { e.x = spot.x; e.y = spot.y; }
          e.n = 1;
        }
        if (e.stateT >= ai.blinkTime) setState(e, 'chase');
      } else if (e.state === 'pills') {
        // volleys of pills that curve toward you
        while (e.n < ai.pillBursts && e.stateT >= ai.pillWindup + e.n * ai.pillGap) {
          if (t) aimAt(e, t);
          fan(w, e, 'pill', ai.pillCount, ai.pillArc, ai.pillSpeed, ai.pillDamage * dmg, aimAngle(e), { homing: ai.pillHoming, life: ai.pillLife, effect: 'slow' });
          w.events.push({ type: 'sound', name: 'pill' });
          e.n++;
        }
        if (e.n >= ai.pillBursts) after();
      } else if (e.state === 'clouds') {
        if (e.stateT >= ai.cloudWindup) {
          // gas clouds that linger and slow you down
          for (let i = 0; i < ai.cloudCount && t; i++) {
            const a = rng.range(0, 6.28), r = i === 0 ? 0 : rng.range(90, 190);
            zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.cloudRadius, ai.cloudDelay + i * 0.12, ai.cloudDamage * dmg, { life: ai.cloudTime, tick: ai.cloudTick * dmg, effect: 'slow', effectTime: 0.6, look: 'cloud' });
          }
          w.events.push({ type: 'sound', name: 'lob' });
          after();
        }
      } else if (e.state === 'curse') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.curseWindup) {
          // a fast bolt that weakens your damage
          fan(w, e, 'curse', e.phase === 2 ? 3 : 1, 0.5, ai.curseSpeed, ai.curseDamage * dmg, aimAngle(e), { effect: 'weak', radius: 8 });
          w.events.push({ type: 'sound', name: 'curse' });
          after();
        }
      } else if (e.state === 'lasers') {
        if (e.stateT >= ai.laserWindup + ai.laserTime + 0.2) after();
      } else if (e.state === 'sweep') {
        // one beam turning all the way round, with rings of pills on top
        while (e.stateT >= ai.laserWindup + e.n * ai.ringEvery && e.stateT < ai.laserWindup + ai.sweepTime) {
          ring(w, e, 'pill', ai.ringCount, ai.ringSpeed, ai.pillDamage * dmg, e.n * 0.26, { life: 4 });
          w.events.push({ type: 'sound', name: 'pill' });
          e.n++;
        }
        if (e.stateT >= ai.laserWindup + ai.sweepTime + 0.2) after();
      } else if (t) {
        if (e.phase === 1) {
          if (e.buffT <= 0) { e.buffT = ai.blinkEvery; setState(e, 'blink'); }
          else if (e.cd <= 0) setState(e, ['pills', 'clouds', 'curse'][e.atk % 3]);
          else if (d < 230) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
          else if (d > 430 || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
        } else if (e.cd <= 0) {
          aimAt(e, t);
          const pick = e.atk % 4;
          const beam = (angle: number, turn: number, life: number) => w.beams.push({
            id: newId(w), ownerId: e.id, angle, turn, delay: ai.laserWindup, life, width: ai.laserWidth, length: ai.laserLength, reach: ai.laserLength, damage: ai.laserDamage * dmg, dead: false,
          });
          if (pick === 0 || pick === 2) {
            // two eye beams that start either side of you and sweep across
            const a = aimAngle(e);
            beam(a - ai.laserSpread, ai.laserTurn, ai.laserTime);
            beam(a + ai.laserSpread, -ai.laserTurn, ai.laserTime);
            setState(e, 'lasers');
          } else if (pick === 1) setState(e, 'pills');
          else {
            beam(aimAngle(e) + Math.PI, ai.sweepTurn * (rng.chance(0.5) ? 1 : -1), ai.sweepTime);
            setState(e, 'sweep');
          }
          if (e.state !== 'pills') w.events.push({ type: 'sound', name: 'laserCharge' });
        } else if (d > 150) chase(w, e, t, ai.giantSpeed, dt);
      }
      break;
    }

    // ---------------------------------------------------------------- THE PIT BOSS (D29)
    case 'pitboss': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) {
        e.phase = 2;
        w.events.push({ type: 'text', x: e.x, y: e.y - 110, text: "NOW YOU'VE DONE IT.", color: 0xff3b3b });
      }
      const two = e.phase === 2;
      const fast = two ? 0.8 : 1;
      const afterAttack = () => { e.cd = two ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      const stomp = () => {
        w.shockwaves.push({ id: newId(w), x: e.x, y: e.y, r: 20, maxR: ai.stompRadius, speed: ai.stompSpeed, damage: ai.stompDamage * dmg, hit: [], dead: false });
        w.events.push({ type: 'shockwave', x: e.x, y: e.y });
      };
      if (e.state === 'counter') {
        if (e.stateT >= ai.counterTime) { e.cd2 = ai.counterCooldown; setState(e, 'chase'); }
      } else if (e.state === 'stompWind') {
        if (e.stateT >= ai.stompWindup * fast) { stomp(); if (two) setState(e, 'stomp2'); else afterAttack(); }
      } else if (e.state === 'stomp2') {
        if (e.stateT >= ai.stomp2Delay) { stomp(); afterAttack(); }
      } else if (e.state === 'diceWind') {
        if (e.stateT >= ai.diceWindup * fast) {
          if (t) aimAt(e, t);
          fan(w, e, 'dice', ai.diceCount, ai.diceArc, ai.diceSpeed, ai.diceDamage * dmg, aimAngle(e), { bounces: ai.diceBounces, life: 3 });
          if (two) fan(w, e, 'dice', ai.diceCount - 1, ai.diceArc, ai.diceSpeed * 0.7, ai.diceDamage * dmg, aimAngle(e), { bounces: ai.diceBounces, life: 3.4 });
          w.events.push({ type: 'sound', name: 'dice' });
          afterAttack();
        }
      } else if (e.state === 'rainWind') {
        if (e.stateT >= ai.rainWindup * fast) {
          // chips rain from the ceiling: get out of the circles
          for (let i = 0; i < ai.rainCount + (two ? 3 : 0) && t; i++) {
            const a = rng.range(0, 6.28), r = i < 2 ? i * 40 : rng.range(60, ai.rainSpread);
            zone(w, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, ai.rainRadius, ai.rainDelay + i * 0.09, ai.rainDamage * dmg);
          }
          w.events.push({ type: 'sound', name: 'lob' });
          afterAttack();
        }
      } else if (e.state === 'chargeWind') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.chargeWindup * fast) setState(e, 'charge');
      } else if (e.state === 'charge') {
        // cannot be parried: dash out of the way. If he hits a wall he stuns himself.
        const moved = goDir(w, e, e.dirX, e.dirY, ai.chargeSpeed, dt);
        if (e.n === 0 && strike(w, e, def.radius + 6, ai.chargeDamage * dmg, true)) e.n = 1;
        if (!moved && e.stateT > 0.12) {
          afterAttack();
          e.stunT = ai.wallDaze;
          w.events.push({ type: 'text', x: e.x, y: e.y - 110, text: 'CRASH!', color: 0xffe14a });
          w.events.push({ type: 'sound', name: 'shockwave' });
        } else if (e.stateT >= ai.chargeTime) afterAttack();
      } else if (t) {
        // D29 — the Smash-style counter: he reads a wind-up (a chip throw or a charging gun) and braces to throw it back.
        const sawWindup = w.players.some((p) => !p.dead && (p.chargeT >= CHIP_THROW.windupThreshold || p.gunCharge >= CHIP_THROW.windupThreshold) && dist(p.x, p.y, e.x, e.y) < ai.counterSightRange);
        if (e.cd2 <= 0 && (sawWindup || e.buffT <= 0)) {
          e.buffT = ai.randomCounterEvery * rng.range(0.7, 1.3);
          setState(e, 'counter');
          w.events.push({ type: 'counterStance', x: e.x, y: e.y });
        } else if (e.cd <= 0) {
          const r = rng.next();
          aimAt(e, t);
          if (d < 230) setState(e, r < 0.45 ? 'stompWind' : r < 0.75 ? 'chargeWind' : 'rainWind');
          else setState(e, r < 0.35 ? 'diceWind' : r < 0.6 ? 'chargeWind' : r < 0.85 ? 'rainWind' : 'stompWind');
        } else if (d > 70) chase(w, e, t, def.speed * (two ? 1.25 : 1), dt);
      }
      break;
    }
  }
}

function groomAlive(w: World): boolean {
  return w.enemies.some((o) => o.type === 'groom' && !o.dead);
}

/** Keep enemies from standing inside each other. */
export function separateEnemies(w: World): void {
  const es = w.enemies;
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const a = es[i], b = es[j];
    if (a.state === 'guard' || b.state === 'guard') continue;
    const min = enemyRadius(a) + enemyRadius(b);
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
    const d = Math.hypot(dx, dy);
    if (d >= min || d < 0.01) continue;
    const push = (min - d) / 2, nx = dx / d, ny = dy / d;
    if (!ENEMIES[a.type].boss) moveBody(w.floor, a, -nx * push, -ny * push, ENEMIES[a.type].radius, 0, true);
    if (!ENEMIES[b.type].boss) moveBody(w.floor, b, nx * push, ny * push, ENEMIES[b.type].radius, 0, true);
  }
}
