// Enemy behaviour. Every type acts visibly differently (D12).

import { ENEMIES, LEVEL_SCALING } from '../data/enemies';
import { CHIP_THROW } from '../data/balance';
import { damagePlayer, dist, enemyDamageMult, moveBody, nearestPlayer, newId, rngOf, spawnProjectile } from './core';
import type { Enemy, Player, World } from './types';

export function spawnEnemy(w: World, type: string, x: number, y: number, level: number): Enemy {
  const def = ENEMIES[type];
  const rng = rngOf(w);
  const hp = Math.round(def.hp * (1 + (level - 1) * LEVEL_SCALING.hpPerLevel));
  const e: Enemy = {
    id: newId(w), type, level, x, y, hp, maxHp: hp,
    state: type === 'security' ? 'guard' : 'chase', stateT: 0,
    cd: rng.range(0.5, 1.5), cd2: rng.range(3, 6),
    dirX: 0, dirY: 1, homeX: x, homeY: y, facing: 1, moving: false, hurtT: 0,
    buffT: type === 'pitboss' ? def.ai.randomCounterEvery : 0,
    angry: false, seed: rng.next(), targetId: -1, phase: 1, dead: false,
  };
  w.enemies.push(e);
  return e;
}

function setState(e: Enemy, s: string) { e.state = s; e.stateT = 0; }

function go(w: World, e: Enemy, tx: number, ty: number, speed: number, dt: number): void {
  const dx = tx - e.x, dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return;
  goDir(w, e, dx / d, dy / d, speed, dt);
}
function goDir(w: World, e: Enemy, nx: number, ny: number, speed: number, dt: number): void {
  const r = ENEMIES[e.type].radius;
  moveBody(w.floor, e, nx * speed * dt, ny * speed * dt, r, 0, true);
  if (Math.abs(nx) > 0.2) e.facing = nx > 0 ? 1 : -1;
  e.moving = true;
}
function aimAt(e: Enemy, p: Player) {
  const d = dist(e.x, e.y, p.x, p.y) || 1;
  e.dirX = (p.x - e.x) / d; e.dirY = (p.y - e.y) / d;
  e.facing = e.dirX >= 0 ? 1 : -1;
}
/** Can a ground-level swing reach this player? Jumping gets you over it. */
function canMelee(e: Enemy, p: Player, range: number): boolean {
  return !p.dead && !p.inSafeRoom && p.z < 20 && dist(e.x, e.y, p.x, p.y) < range + 13;
}
function fan(w: World, e: Enemy, kind: 'dice' | 'champagne', count: number, arc: number, speed: number, damage: number) {
  const base = Math.atan2(e.dirY, e.dirX);
  for (let i = 0; i < count; i++) {
    const a = base - arc / 2 + (arc * i) / Math.max(1, count - 1);
    spawnProjectile(w, { kind, x: e.x, y: e.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, damage, radius: 6, life: 2 });
  }
}

export function stepEnemy(w: World, e: Enemy, dt: number): void {
  const def = ENEMIES[e.type];
  const ai = def.ai;
  e.hurtT -= dt; e.cd -= dt; e.cd2 -= dt; e.buffT -= dt; e.stateT += dt;
  e.moving = false;
  const t = nearestPlayer(w, e.x, e.y);
  const d = t ? dist(e.x, e.y, t.x, t.y) : Infinity;
  const dmg = enemyDamageMult(e);

  switch (e.type) {
    case 'old': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          if (t) {
            aimAt(e, t);
            spawnProjectile(w, { kind: 'coin', x: e.x, y: e.y, vx: e.dirX * ai.coinSpeed, vy: e.dirY * ai.coinSpeed, damage: ai.coinDamage * dmg, radius: 6, life: 2.4 });
            w.events.push({ type: 'sound', name: 'coin' });
          }
          e.cd = ai.cooldown;
          setState(e, 'chase');
        }
      } else if (t) {
        if (d > ai.range) go(w, e, t.x, t.y, def.speed, dt);
        else if (e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d < ai.range * 0.45) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed * 0.7, dt);
      }
      break;
    }
    case 'drunk': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) { setState(e, 'lunge'); e.phase = 0; }
      } else if (e.state === 'lunge') {
        goDir(w, e, e.dirX, e.dirY, ai.lungeSpeed, dt);
        if (e.phase === 0) for (const p of w.players) if (canMelee(e, p, def.radius + 4) && damagePlayer(w, p, ai.lungeDamage * dmg)) e.phase = 1;
        if (e.stateT >= ai.lungeTime) setState(e, 'dazed');
      } else if (e.state === 'dazed') {
        if (e.stateT >= ai.dazedTime) { setState(e, 'chase'); e.cd = 1.2; }
      } else if (t) {
        if (d < ai.lungeRange && e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else {
          // stagger: weave from side to side on the way in
          const a = Math.atan2(t.y - e.y, t.x - e.x) + Math.sin(w.time * 2.3 + e.seed * 20) * ai.wobble;
          goDir(w, e, Math.cos(a), Math.sin(a), def.speed, dt);
        }
      }
      break;
    }
    case 'bachelor': {
      const speed = def.speed * (e.buffT > 0 ? ai.rallySpeed : 1) * (e.angry && !groomAlive(w) ? ai.avengeSpeed : 1);
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          for (const p of w.players) if (canMelee(e, p, ai.punchRange + 10)) damagePlayer(w, p, ai.punchDamage * dmg);
          e.cd = ai.cooldown;
          setState(e, 'chase');
        }
      } else if (t) {
        if (d < ai.punchRange + 13 && e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > 80) {
          // circle in as a pack rather than a straight line
          const a = e.seed * Math.PI * 2 + w.time * 0.9;
          go(w, e, t.x + Math.cos(a) * 50, t.y + Math.sin(a) * 50, speed, dt);
        } else if (d > ai.punchRange) go(w, e, t.x, t.y, speed, dt);
      }
      break;
    }
    case 'groom': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.sprayWindup) {
          fan(w, e, 'champagne', ai.sprayCount, ai.sprayArc, ai.spraySpeed, ai.sprayDamage * dmg);
          w.events.push({ type: 'sound', name: 'spray' });
          e.cd = ai.sprayCooldown;
          setState(e, 'chase');
        }
      } else if (t) {
        if (e.cd2 <= 0 && d < 650) {
          e.cd2 = ai.rallyCooldown;
          for (const o of w.enemies) if (o.type === 'bachelor' && !o.dead) o.buffT = ai.rallyTime;
          w.events.push({ type: 'text', x: e.x, y: e.y - 60, text: "LET'S GOOO!", color: 0xffe14a });
        }
        if (d < ai.sprayRange && e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > 190) go(w, e, t.x, t.y, def.speed, dt);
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
        else go(w, e, e.homeX, e.homeY, def.speed, dt);
        if (t && e.angry && dist(t.x, t.y, e.homeX, e.homeY) < ai.leash * 0.8) setState(e, 'chase');
        e.angry = false;
      } else if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          for (const p of w.players) if (canMelee(e, p, ai.batonRange + 12)) damagePlayer(w, p, ai.batonDamage * dmg);
          e.cd = ai.cooldown;
          setState(e, 'chase');
        }
      } else {
        // chase
        if (!t || homeD > ai.leash) { setState(e, 'return'); e.angry = false; }
        else if (d < ai.batonRange + 13 && e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > ai.batonRange) go(w, e, t.x, t.y, def.speed, dt);
      }
      break;
    }
    case 'pitboss': {
      if (e.phase === 1 && e.hp < e.maxHp * 0.5) {
        e.phase = 2;
        w.events.push({ type: 'text', x: e.x, y: e.y - 110, text: "NOW YOU'VE DONE IT.", color: 0xff3b3b });
      }
      const fast = e.phase === 2 ? 0.8 : 1;
      const afterAttack = () => { e.cd = e.phase === 2 ? ai.phase2Cooldown : ai.attackCooldown; setState(e, 'chase'); };
      if (e.state === 'counter') {
        if (e.stateT >= ai.counterTime) { e.cd2 = ai.counterCooldown; setState(e, 'chase'); }
      } else if (e.state === 'stompWind') {
        if (e.stateT >= ai.stompWindup * fast) {
          w.shockwaves.push({ id: newId(w), x: e.x, y: e.y, r: 20, maxR: ai.stompRadius, speed: ai.stompSpeed, damage: ai.stompDamage * dmg, hit: [], dead: false });
          w.events.push({ type: 'shockwave', x: e.x, y: e.y });
          afterAttack();
        }
      } else if (e.state === 'diceWind') {
        if (e.stateT >= ai.diceWindup * fast) {
          if (t) aimAt(e, t);
          fan(w, e, 'dice', ai.diceCount + (e.phase === 2 ? 2 : 0), ai.diceArc, ai.diceSpeed, ai.diceDamage * dmg);
          w.events.push({ type: 'sound', name: 'dice' });
          afterAttack();
        }
      } else if (e.state === 'chargeWind') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.chargeWindup * fast) { setState(e, 'charge'); e.targetId = 0; }
      } else if (e.state === 'charge') {
        goDir(w, e, e.dirX, e.dirY, ai.chargeSpeed, dt);
        if (e.targetId === 0) for (const p of w.players) if (canMelee(e, p, def.radius + 6) && damagePlayer(w, p, ai.chargeDamage * dmg)) e.targetId = 1;
        if (e.stateT >= ai.chargeTime) afterAttack();
      } else if (t) {
        // D29 — the Smash-style counter: he reads a wind-up and braces to throw it back.
        const sawWindup = w.players.some((p) => !p.dead && p.chargeT >= CHIP_THROW.windupThreshold && dist(p.x, p.y, e.x, e.y) < ai.counterSightRange);
        if (e.cd2 <= 0 && (sawWindup || e.buffT <= 0)) {
          e.buffT = ai.randomCounterEvery * rngOf(w).range(0.7, 1.3);
          setState(e, 'counter');
          w.events.push({ type: 'counterStance', x: e.x, y: e.y });
        } else if (e.cd <= 0) {
          const r = rngOf(w).next();
          aimAt(e, t);
          if (d < 210) setState(e, r < 0.6 ? 'stompWind' : 'chargeWind');
          else setState(e, r < 0.45 ? 'diceWind' : r < 0.8 ? 'chargeWind' : 'stompWind');
        } else if (d > 70) go(w, e, t.x, t.y, def.speed * (e.phase === 2 ? 1.25 : 1), dt);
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
    const min = ENEMIES[a.type].radius + ENEMIES[b.type].radius;
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d >= min || d < 0.01) continue;
    const push = (min - d) / 2, nx = dx / d, ny = dy / d;
    if (!ENEMIES[a.type].boss) moveBody(w.floor, a, -nx * push, -ny * push, ENEMIES[a.type].radius, 0, true);
    if (!ENEMIES[b.type].boss) moveBody(w.floor, b, nx * push, ny * push, ENEMIES[b.type].radius, 0, true);
  }
}
