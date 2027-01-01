// The themed guests: gift shop, spa, drag brunch, magic show, clinic, counting room and high-limit room.
// Each one asks a different question, so no floor can be beaten by just backing away and shooting.

import { ENEMIES } from '../data/enemies';
import { aimAngle, aimAt, chase, fan, go, goDir, sees, setState, shoot, shove, sound, strike, text, touch, zone } from './ai';
import { dist, rngOf } from './core';
import { tileAtWorld, tileHeight } from './map';
import { clearLine, dirToPlayer } from './path';
import type { Enemy, Player, World } from './types';

export const angleDiff = (a: number, b: number): number => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

/** Riot guards: does the shield stop something coming from this direction? */
export function shielded(e: Enemy, vx: number, vy: number): boolean {
  if (e.type !== 'riot' || e.stunT > 0 || e.frozenT > 0 || e.state === 'open') return false;
  return Math.abs(angleDiff(Math.atan2(-vy, -vx), e.a)) < ENEMIES.riot.ai.arc;
}

/** Dancers all follow the same beat. 0..bar seconds. */
export const beat = (w: World): number => w.time % ENEMIES.dancer.ai.bar;

export function stepFoe(w: World, e: Enemy, t: Player | null, d: number, dmg: number, dt: number): void {
  const def = ENEMIES[e.type], ai = def.ai, rng = rngOf(w);
  switch (e.type) {
    // ------------------------------------------------ gift shop
    case 'tourist': {
      if (e.state === 'windup') {
        if (e.stateT < ai.windup * 0.7 && t) aimAt(e, t); // then the camera is locked: step out of the frame
        if (e.stateT >= ai.windup) {
          w.events.push({ type: 'flash', x: e.x, y: e.y, hit: false });
          const a = aimAngle(e);
          setState(e, 'chase'); e.cd = ai.cooldown;
          for (const p of w.players) {
            if (dist(e.x, e.y, p.x, p.y) > ai.reach || Math.abs(angleDiff(Math.atan2(p.y - e.y, p.x - e.x), a)) > ai.cone || !clearLine(w.floor, e.x, e.y, p.x, p.y)) continue;
            if (touch(w, e, p, ai.flashDamage * dmg) === 'hit') { p.slowT = Math.max(p.slowT, 1.8); w.events.push({ type: 'flash', x: p.x, y: p.y, hit: true }); }
          }
        }
      } else if (t) {
        if (d > ai.range || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d < 140) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
      }
      return;
    }
    case 'plush': case 'plushling': case 'rabbit': {
      // hoppers: a hop, a rest, a hop. Hit them while they rest.
      if (e.state === 'hop') {
        goDir(w, e, e.dirX, e.dirY, def.speed, dt);
        if (e.type !== 'rabbit' && e.n === 0 && strike(w, e, def.radius, ai.damage * dmg)) e.n = 1;
        if (e.state === 'hop' && e.stateT >= ai.hopTime) {
          e.atk++;
          if (e.type === 'rabbit' && e.atk % 2 === 0) { zone(w, e.x, e.y, ai.bombRadius, ai.bombDelay, ai.bombDamage * dmg, { look: 'bomb' }); sound(w, 'fuse'); }
          setState(e, 'chase');
        }
      } else if (t && e.stateT >= ai.restTime) {
        if (e.type === 'rabbit') {
          // circles you, and never in quite the same direction
          const side = e.seed < 0.5 ? 1 : -1, a = Math.atan2(e.y - t.y, e.x - t.x) + side * rng.range(0.4, 1.3);
          const tx = t.x + Math.cos(a) * ai.orbit, ty = t.y + Math.sin(a) * ai.orbit, m = dist(tx, ty, e.x, e.y) || 1;
          if (d > ai.orbit * 2 || !sees(w, e, t)) { const v = dirToPlayer(w, e, t); e.dirX = v.x; e.dirY = v.y; } else { e.dirX = (tx - e.x) / m; e.dirY = (ty - e.y) / m; }
        } else {
          const v = dirToPlayer(w, e, t), a = Math.atan2(v.y, v.x) + rng.range(-0.25, 0.25);
          e.dirX = Math.cos(a); e.dirY = Math.sin(a);
        }
        setState(e, 'hop');
      }
      return;
    }

    // ------------------------------------------------ spa
    case 'towelboy': {
      if (e.state === 'windup') {
        if (e.stateT < ai.windup * 0.65 && t) aimAt(e, t);
        if (e.stateT >= ai.windup) {
          const x2 = e.x + e.dirX * ai.reach, y2 = e.y + e.dirY * ai.reach, ux = e.dirX, uy = e.dirY;
          w.events.push({ type: 'whip', x1: e.x, y1: e.y, x2, y2 });
          setState(e, 'chase'); e.cd = ai.cooldown;
          for (const p of w.players) {
            const along = (p.x - e.x) * ux + (p.y - e.y) * uy, off = Math.abs((p.x - e.x) * uy - (p.y - e.y) * ux);
            if (along < 0 || along > ai.reach || off > ai.width + 13 || !clearLine(w.floor, e.x, e.y, p.x, p.y)) continue;
            if (touch(w, e, p, ai.damage * dmg) === 'hit') shove(p, e.x - p.x, e.y - p.y, ai.pull); // reeled in
          }
        }
      } else if (t) {
        if (d > ai.range || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d < 120) goDir(w, e, (e.x - t.x) / d, (e.y - t.y) / d, def.speed, dt);
      }
      return;
    }
    case 'bather': {
      if (e.state === 'windup') {
        if (t && e.stateT < ai.windup * 0.75) aimAt(e, t);
        if (e.stateT >= ai.windup) { setState(e, 'roll'); sound(w, 'boing'); }
      } else if (e.state === 'roll') {
        // rolls and bounces off the walls
        const x = e.x, y = e.y;
        if (!goDir(w, e, e.dirX, e.dirY, ai.rollSpeed, dt)) {
          const r = def.radius + 8;
          if (tileHeight(tileAtWorld(w.floor, x + Math.sign(e.dirX) * r, y)) > 0) e.dirX = -e.dirX;
          if (tileHeight(tileAtWorld(w.floor, x, y + Math.sign(e.dirY) * r)) > 0) e.dirY = -e.dirY;
        }
        if (e.n === 0 && strike(w, e, def.radius + 3, ai.damage * dmg)) { e.n = 1; if (t) shove(t, t.x - e.x, t.y - e.y, 420); }
        if (e.state === 'roll' && e.stateT >= ai.rollTime) { setState(e, 'chase'); e.cd = ai.cooldown; }
      } else if (t) {
        if (d < ai.range && e.cd <= 0 && sees(w, e, t)) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > 90) chase(w, e, t, def.speed, dt);
      }
      return;
    }

    // ------------------------------------------------ drag brunch
    case 'dancer': {
      if (!t) return;
      const b = beat(w);
      if (b < ai.moveTime) {
        // everyone glides to their mark in the ring around you
        if (e.state !== 'chase') setState(e, 'chase');
        e.n = 0;
        const a = e.seed * Math.PI * 2 + Math.floor(w.time / ai.bar) * 0.8;
        if (d > ai.range * 1.8 || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
        else { const x = t.x + Math.cos(a) * ai.range, y = t.y + Math.sin(a) * ai.range; if (dist(e.x, e.y, x, y) > 10) go(w, e, x, y, def.speed, dt); }
      } else if (b < ai.throwAt) {
        if (e.state !== 'windup') setState(e, 'windup'); // strike a pose
        aimAt(e, t);
      } else if (e.state === 'windup') {
        if (d < 520 && sees(w, e, t)) { fan(w, e, 'heel', ai.count, ai.arc, ai.speed, ai.damage * dmg); sound(w, 'card'); }
        setState(e, 'pose');
      }
      return;
    }
    case 'bachelorette': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) {
          w.events.push({ type: 'explosion', x: e.x, y: e.y, r: ai.reach * 0.6 });
          text(w, e, 56, 'WOOOOO!', 0xff8ad8); sound(w, 'woo');
          setState(e, 'chase'); e.cd = ai.cooldown;
          for (const p of w.players) if (dist(e.x, e.y, p.x, p.y) < ai.reach && touch(w, e, p, ai.damage * dmg) === 'hit') shove(p, p.x - e.x, p.y - e.y, 560);
          for (const o of w.enemies) if (o !== e && !o.dead && !ENEMIES[o.type].boss && dist(e.x, e.y, o.x, o.y) < 330) o.buffT = Math.max(o.buffT, ai.rally);
        }
      } else if (t) {
        if (d < ai.range && e.cd <= 0) setState(e, 'windup');
        else if (d > ai.range * 0.7) chase(w, e, t, def.speed, dt);
      }
      return;
    }

    // ------------------------------------------------ magic show
    case 'assistant': case 'tophalf': {
      if (e.state === 'windup') {
        if (t) aimAt(e, t);
        if (e.stateT >= ai.windup) { fan(w, e, 'knife', ai.count, ai.arc, ai.speed, ai.damage * dmg, aimAngle(e), { life: 1.6 }); sound(w, 'knife'); e.cd = ai.cooldown; setState(e, 'chase'); }
      } else if (t) {
        if (d > ai.range || !sees(w, e, t)) chase(w, e, t, def.speed, dt);
        else if (e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else { const s = Math.floor(w.time / 2 + e.seed * 7) % 2 ? 1 : -1; goDir(w, e, (-(t.y - e.y) / d) * s, ((t.x - e.x) / d) * s, def.speed * 0.8, dt); }
      }
      return;
    }
    case 'bottomhalf': case 'capsule': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) { strike(w, e, ai.punchRange + 8, ai.damage * dmg); if (e.state === 'windup') { e.cd = ai.cooldown; setState(e, 'chase'); } }
      } else if (t) {
        if (d < ai.punchRange + 13 && e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > ai.punchRange) chase(w, e, t, def.speed, dt);
      }
      return;
    }
    case 'statue': {
      if (!t) return;
      // frozen while anybody is aiming at them
      const seen = w.players.some((p) => !p.dead && !p.inSafeRoom && dist(p.x, p.y, e.x, e.y) < 620 && Math.abs(angleDiff(Math.atan2(e.y - p.y, e.x - p.x), p.aim)) < ai.view && clearLine(w.floor, p.x, p.y, e.x, e.y));
      e.count = seen ? 1 : 0; // for the screen: which pose to hold
      if (seen) { e.stateT = Math.min(e.stateT, 0.1); return; }
      if (e.state === 'windup') {
        if (e.stateT >= 0.3) { strike(w, e, ai.reach + 10, ai.damage * dmg); if (e.state === 'windup') { setState(e, 'chase'); e.cd = ai.cooldown; } }
      } else if (d < ai.reach + 10 && e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
      else if (d > ai.reach) chase(w, e, t, def.speed, dt);
      return;
    }
    case 'elvish': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) { setState(e, 'sing'); if (t) aimAt(e, t); }
      } else if (e.state === 'sing') {
        while (e.n < ai.notes && e.stateT >= e.n * ai.gap) { shoot(w, e, 'note', aimAngle(e), ai.speed, ai.damage * dmg, { wave: ai.wave * (e.n % 2 ? 1 : -1), radius: 8, life: 3 }); e.n++; sound(w, 'note'); }
        if (e.n >= ai.notes) { e.cd = ai.cooldown; setState(e, 'chase'); }
      } else if (e.state === 'hipWind') {
        if (e.stateT >= 0.42) {
          text(w, e, 60, 'UH-HUH.', 0xffe14a);
          setState(e, 'chase'); e.cd = 1.4;
          for (const p of w.players) if (dist(e.x, e.y, p.x, p.y) < ai.hipReach && touch(w, e, p, ai.hipDamage * dmg) === 'hit') shove(p, p.x - e.x, p.y - e.y, 620);
        }
      } else if (t) {
        if (d < ai.hipRange && e.cd <= 0.6) setState(e, 'hipWind');
        else if (d < ai.range && e.cd <= 0 && sees(w, e, t)) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > 170) chase(w, e, t, def.speed, dt);
      }
      return;
    }

    // ------------------------------------------------ clinic
    case 'rep': {
      // heals the most hurt guest in reach, and runs away from you
      let tgt: Enemy | null = null, low = 0.98;
      for (const o of w.enemies) if (o !== e && !o.dead && !ENEMIES[o.type].prop && !ENEMIES[o.type].boss && dist(o.x, o.y, e.x, e.y) < ai.reach && o.hp / o.maxHp < low) { low = o.hp / o.maxHp; tgt = o; }
      e.targetId = tgt ? tgt.id : -1;
      if (tgt) tgt.hp = Math.min(tgt.maxHp, tgt.hp + tgt.maxHp * ai.heal * dt);
      if (!t) return;
      if (d < ai.flee) {
        const s = e.seed < 0.5 ? 1 : -1, ax = (e.x - t.x) / d, ay = (e.y - t.y) / d;
        if (!goDir(w, e, ax, ay, def.speed, dt)) goDir(w, e, -ay * s, ax * s, def.speed, dt);
      } else if (d > ai.reach + 120) chase(w, e, t, def.speed, dt);
      if (e.cd <= 0 && d < 420 && sees(w, e, t)) { aimAt(e, t); fan(w, e, 'pill', 2, 0.35, ai.speed, ai.damage * dmg); sound(w, 'pill'); e.cd = ai.cooldown; }
      return;
    }

    // ------------------------------------------------ counting room
    case 'riot': {
      if (e.state === 'windup') {
        if (e.stateT >= ai.windup) { setState(e, 'bash'); e.dirX = Math.cos(e.a); e.dirY = Math.sin(e.a); }
      } else if (e.state === 'bash') {
        goDir(w, e, e.dirX, e.dirY, ai.dash, dt);
        if (e.n === 0 && strike(w, e, def.radius + 8, ai.damage * dmg)) { e.n = 1; if (t && e.state === 'bash') shove(t, e.dirX, e.dirY, 480); }
        if (e.state === 'bash' && e.stateT >= ai.dashTime) setState(e, 'open'); // over-reached: the shield is down for a moment
      } else if (e.state === 'open') {
        if (e.stateT >= 0.75) { setState(e, 'chase'); e.cd = ai.cooldown; }
      } else if (t) {
        const want = Math.atan2(t.y - e.y, t.x - e.x), da = angleDiff(want, e.a);
        e.a += Math.max(-ai.turn * dt, Math.min(ai.turn * dt, da)); // he turns slowly: run around him
        if (d < ai.bashRange + 13 && e.cd <= 0 && Math.abs(da) < 0.5) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > 44) chase(w, e, t, def.speed, dt);
      }
      return;
    }
    case 'drone': {
      if (!t) return;
      if (e.state === 'windup') {
        if (e.stateT < ai.windup * 0.65) aimAt(e, t); // the line follows you, then locks
        if (e.stateT >= ai.windup) { shoot(w, e, 'knife', aimAngle(e), ai.speed, ai.damage * dmg, { look: 'zap', life: 1 }); sound(w, 'zap'); e.cd = ai.cooldown; setState(e, 'chase'); }
        return;
      }
      const overWall = tileHeight(tileAtWorld(w.floor, e.x, e.y)) > 20;
      const a = Math.atan2(e.y - t.y, e.x - t.x) + (e.seed < 0.5 ? 0.6 : -0.6) * dt * 2, r = ai.range * (0.7 + e.seed * 0.3);
      if (overWall) go(w, e, t.x, t.y, def.speed, dt);
      else if (d > ai.range * 1.3) go(w, e, t.x, t.y, def.speed, dt);
      else go(w, e, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, def.speed * 0.6, dt);
      if (e.cd <= 0 && d < ai.range * 1.35 && !overWall) { aimAt(e, t); setState(e, 'windup'); }
      return;
    }

    // ------------------------------------------------ high-limit room
    case 'loanshark': {
      if (e.state === 'windup') {
        if (t && e.stateT < ai.windup * 0.6) aimAt(e, t);
        if (e.stateT >= ai.windup) { setState(e, 'leap'); sound(w, 'splash'); }
      } else if (e.state === 'leap') {
        goDir(w, e, e.dirX, e.dirY, ai.leapSpeed, dt);
        if (e.n === 0) for (const p of w.players) {
          if (dist(e.x, e.y, p.x, p.y) > def.radius + 18) continue;
          const r = touch(w, e, p, ai.damage * dmg);
          if (r) e.n = 1;
          if (r !== 'hit') continue;
          const take = Math.min(p.chips, Math.max(ai.minSteal, Math.round(p.chips * ai.steal)));
          p.chips -= take; e.pot += take;
          if (take > 0) w.events.push({ type: 'text', x: p.x, y: p.y - 50, text: `-${take} CHIPS`, color: 0xff5a5a });
        }
        if (e.state === 'leap' && e.stateT >= ai.leapTime) setState(e, 'flop');
      } else if (e.state === 'flop') {
        if (e.stateT >= ai.flop) { setState(e, 'swim'); e.cd = 0.9; }
      } else {
        if (e.state !== 'swim') setState(e, 'swim'); // under the carpet: cannot be hit
        if (!t) return;
        if (d < ai.biteRange && e.cd <= 0) { aimAt(e, t); setState(e, 'windup'); }
        else if (d > 60) chase(w, e, t, def.speed, dt);
      }
      return;
    }
  }
}
