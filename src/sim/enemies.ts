// What enemies do each step, and the first few guests. The themed guests are in foes.ts, the bosses in bosses.ts.
// Every type acts visibly differently (D12). All the numbers come from src/data/enemies.ts.

import { BOSS_TUNE, GUEST_TUNE, POPULATION } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { SIDE_GAMES } from '../data/rooms';
import { aimAngle, aimAt, chase, fan, go, goDir, ring, sees, setState, shoot, sound, spawnEnemy, strike, wave, zone } from './ai';
import { stepBoss, stunnedBoss } from './bosses';
import { damageMult } from './charms';
import { blocked, dist, enemyDamageMult, enemyRadius, hurtEnemy, moveBody, nearestPlayer } from './core';
import { stepFoe } from './foes';
import { dirToPlayer } from './path';
import type { Enemy, World } from './types';

export { spawnEnemy } from './ai';

// ------------------------------------------------------------------ one step for one enemy

export function stepEnemy(w: World, e: Enemy, dt: number): void {
  const def = ENEMIES[e.type];
  const ai = def.ai;
  if (def.prop) { e.hurtT -= dt; e.stateT += dt; return; }
  const cdRate = def.boss ? BOSS_TUNE.haste : GUEST_TUNE.haste * (e.elite === 'wired' ? 1.4 : 1);
  e.hurtT -= dt; e.cd -= dt * cdRate; e.cd2 -= dt; e.buffT -= dt; e.zapT -= dt; e.markT -= dt; e.open -= dt;
  if (e.recent > 0) e.recent *= Math.exp(-dt);
  if (e.chill > 0) e.chill = Math.max(0, e.chill - 0.12 * dt);
  if (e.burnT > 0) {
    // on fire: a bite of damage twice a second
    const before = Math.floor(e.burnT * 2);
    e.burnT -= dt;
    const by = w.players.find((q) => q.id === e.burnBy) ?? null;
    if (Math.floor(e.burnT * 2) !== before) hurtEnemy(w, e, (e.burnDps * 0.5) / (by ? Math.max(0.2, damageMult(by, w.floorIndex)) : 1), by, 0, 0, true);
    if (e.burnT <= 0) e.burnDps = 0;
    if (e.dead) return;
  }
  if (e.frozenT > 0) { e.frozenT -= dt; e.moving = false; return; }
  e.stateT += dt;
  e.moving = false;
  // being shoved back
  if (Math.abs(e.kx) + Math.abs(e.ky) > 1) {
    moveBody(w.floor, e, e.kx * dt, e.ky * dt, def.radius, 0, true);
    const fr = Math.pow(0.002, dt);
    e.kx *= fr; e.ky *= fr;
  }
  // stunned by a parry (or by charging into a wall): cannot act
  if (e.stunT > 0) { e.stunT -= dt; if (def.boss) stunnedBoss(e); return; }
  const t = nearestPlayer(w, e.x, e.y);
  const d = t ? dist(e.x, e.y, t.x, t.y) : Infinity;
  const dmg = enemyDamageMult(w, e);

  // Enemies do nothing until a player comes close (or attacks them). Boss-room enemies wait
  // for the fight to start (a player walking into the room).
  if (e.state === 'idle') {
    const noticed = e.bossRoom ? w.floor.bossAwake : !!t && d < (e.room >= 0 ? 2000 : e.type === 'plush' ? ai.aggro : POPULATION.aggroRange);
    if ((e.angry && (!e.bossRoom || w.floor.bossAwake)) || noticed) {
      setState(e, 'chase');
      if (!e.bossRoom) for (const o of w.enemies) if (o.state === 'idle' && !o.dead && !o.bossRoom && dist(e.x, e.y, o.x, o.y) < POPULATION.alertRange + POPULATION.alertPerFloor * Math.min(w.floorIndex, 10)) o.angry = true;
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

  if (e.elite === 'champ' && t && e.open <= 0 && d < 700) {
    // the bouncer: a stomp, then a fistful of 7s, on top of whatever this guest normally does
    const G = SIDE_GAMES; e.open = G.champEvery;
    if (Math.floor(w.time / G.champEvery) % 2) wave(w, e, G.champSpeed, G.champReach, G.champDamage * dmg);
    else { aimAt(e, t); fan(w, e, 'seven', 7, 1.2, 250, G.champDamage * 0.7 * dmg, aimAngle(e), { radius: 9, life: 3 }); sound(w, 'dice'); }
  }
  if (def.boss) { stepBoss(w, e, t, d, dmg, dt); return; }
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
        if (d > ai.range + 60) chase(w, e, t, def.speed, dt);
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
        else if (d > 180) chase(w, e, t, def.speed, dt);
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
        else go(w, e, e.homeX, e.homeY, def.speed, dt);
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
    default: stepFoe(w, e, t, d, dmg, dt);
  }
}

/** Some guests are not finished when you beat them. */
export function afterDeaths(w: World): void {
  for (const e of w.enemies.slice()) {
    if (!e.dead || e.state !== 'beaten') continue;
    const kid = (type: string, dx: number) => {
      const k = spawnEnemy(w, type, e.x + dx, e.y, e.level);
      if (blocked(w.floor, k.x, k.y, ENEMIES[type].radius, 0, true)) { k.x = e.x; k.y = e.y; }
      k.angry = true; k.bossRoom = e.bossRoom; k.room = e.room; k.state = 'chase'; k.cd = 0.6; k.kx = dx * 8;
    };
    if (e.type === 'plush') for (let i = 0; i < ENEMIES.plush.ai.spawn; i++) kid('plushling', i ? 16 : -16);
    else if (e.type === 'assistant') { kid('tophalf', -14); kid('bottomhalf', 14); }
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
