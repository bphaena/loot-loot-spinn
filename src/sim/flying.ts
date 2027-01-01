// Everything in the air or on the floor: shots, shockwaves, warning circles, laser beams, pickups, and your pets.

import { DROPS, PARRY, PLAYER, TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { angleDiff, shielded } from './foes';
import { chipHitsBoss } from './bosses';
import { gunStats, has } from './charms';
import { targetHit } from './coaster';
import {
  addCount, breakThings, damagePlayer, dist, enemyRadius, explodeAt, healPlayer, hitEffects, hurtEnemy, parryRadius, parrySuccess, spawnPickup, spawnProjectile, untouchable,
} from './core';
import { effectiveStats } from './gear';
import { isSafeTile, tileAtWorld, tileHeight } from './map';
import type { Enemy, Player, Projectile, World } from './types';

/** The nearest enemy a shot could reach. */
export function nearestEnemy(w: World, x: number, y: number, range: number, skip: number[] = []): Enemy | null {
  let best: Enemy | null = null, bd = range;
  for (const e of w.enemies) {
    if (e.dead || skip.includes(e.id) || untouchable(e) || (e.bossRoom && !w.floor.bossAwake) || e.state === 'idle' && ENEMIES[e.type].boss) continue;
    if (e.type === 'pitboss' && e.state === 'counter') continue;
    const d = dist(x, y, e.x, e.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function steer(pr: Projectile, x: number, y: number, rate: number, dt: number): void {
  const cur = Math.atan2(pr.vy, pr.vx), da = angleDiff(Math.atan2(y - pr.y, x - pr.x), cur);
  const na = cur + Math.max(-rate * dt, Math.min(rate * dt, da)), sp = Math.hypot(pr.vx, pr.vy);
  pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp;
}

export function stepProjectiles(w: World, dt: number): void {
  const f = w.floor;
  // Shots added along the way (shards, reflections) wait for the next step, so no chain reaction can run forever inside one.
  const n = w.projectiles.length;
  for (let i = 0; i < n && i < w.projectiles.length; i++) {
    const pr = w.projectiles[i];
    if (pr.dead) continue;
    pr.age += dt;
    if (pr.wait > 0) { pr.wait -= dt; continue; }
    const owner = pr.fromPlayer ? w.players.find((p) => p.id === pr.ownerId) ?? null : null;
    if (pr.homing > 0) {
      if (!pr.fromPlayer) {
        let tgt: Player | null = null, bd = Infinity;
        for (const p of w.players) { const d = dist(pr.x, pr.y, p.x, p.y); if (!p.dead && !p.inSafeRoom && d < bd) { bd = d; tgt = p; } }
        if (tgt) steer(pr, tgt.x, tgt.y, pr.homing, dt);
      } else if (!pr.back) { const e = nearestEnemy(w, pr.x, pr.y, 260, pr.hit); if (e) steer(pr, e.x, e.y - 6, pr.homing, dt); }
    }
    if (pr.boomerang && !pr.back && pr.life < pr.maxLife * 0.5) { pr.back = true; pr.hit = []; pr.life = pr.maxLife; }
    if (pr.back && owner) {
      // on its way home: it cuts through everyone again
      const d = dist(pr.x, pr.y, owner.x, owner.y), sp = Math.hypot(pr.vx, pr.vy);
      if (d < 26) { pr.dead = true; continue; }
      pr.vx = ((owner.x - pr.x) / d) * sp; pr.vy = ((owner.y - pr.y) / d) * sp;
    }
    if (pr.rehit > 0) { pr.rehitT -= dt; if (pr.rehitT <= 0) { pr.rehitT = pr.rehit; pr.hit = []; } }
    if (pr.grow > 0) pr.radius += pr.grow * dt;
    const wasSafe = isSafeTile(tileAtWorld(f, pr.x, pr.y));
    const ox = pr.x, oy = pr.y;
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    if (pr.wave) { const sp = Math.hypot(pr.vx, pr.vy) || 1, k = Math.cos(pr.age * 5) * pr.wave * 42 * dt; pr.x += (-pr.vy / sp) * k; pr.y += (pr.vx / sp) * k; }
    pr.life -= dt;
    const t = tileAtWorld(f, pr.x, pr.y);
    // safe rooms: nothing flies in or out
    if (isSafeTile(t) !== wasSafe) { endProjectile(w, pr, ox, oy, false); continue; }
    if (tileHeight(t) > 20) {
      const broke = pr.fromPlayer && breakThings(w, pr.x, pr.y, 6, owner);
      if (pr.bounces > 0 && !broke) {
        pr.bounces--;
        // work out which side we hit and flip that direction
        if (tileHeight(tileAtWorld(f, ox + pr.vx * dt, oy)) > 20) pr.vx = -pr.vx;
        if (tileHeight(tileAtWorld(f, ox, oy + pr.vy * dt)) > 20) pr.vy = -pr.vy;
        pr.x = ox; pr.y = oy;
        if (!pr.bounced && pr.fx?.bounceDamage) pr.damage *= 1 + pr.fx.bounceDamage;
        pr.bounced = true; pr.hit = [];
      } else if (pr.back) { /* a returning shot comes back through anything */ }
      else { endProjectile(w, pr, ox, oy, true); continue; }
    }
    if (pr.life <= 0) { endProjectile(w, pr, pr.x, pr.y, false); continue; }
    if (pr.fromPlayer) hitEnemies(w, pr, owner); else hitPlayers(w, pr);
  }
}

function hitEnemies(w: World, pr: Projectile, owner: Player | null): void {
  for (const e of w.enemies) {
    if (e.dead || pr.hit.includes(e.id) || untouchable(e)) continue;
    const def = ENEMIES[e.type];
    if (dist(pr.x, pr.y, e.x, e.y - 6) > pr.radius + enemyRadius(e) + 4) continue;
    if (e.type === 'target') {
      targetHit(w, e);
      if (pr.pierce > 0) { pr.pierce--; continue; }
      pr.dead = true; return;
    }
    if (e.type === 'pitboss' && e.state === 'counter') {
      // D29 — countered! The hit is thrown straight back. (Shards from an effect just fizzle.)
      if (pr.proc) { pr.dead = true; return; }
      const ai = def.ai, tgt = owner ?? w.players[0], d = dist(e.x, e.y, tgt.x, tgt.y) || 1;
      spawnProjectile(w, {
        kind: 'reflect', x: e.x, y: e.y, vx: ((tgt.x - e.x) / d) * ai.reflectSpeed, vy: ((tgt.y - e.y) / d) * ai.reflectSpeed,
        damage: pr.charged ? ai.reflectChargedDamage : ai.reflectDamage, radius: 7, life: 2,
      });
      w.events.push({ type: 'counter', x: e.x, y: e.y });
      pr.dead = true;
      return;
    }
    if (pr.explode > 0) { endProjectile(w, pr, pr.x, pr.y, false); return; }
    if (shielded(e, pr.vx, pr.vy) && !pr.parried) {
      // clang: straight into the riot shield
      w.events.push({ type: 'text', x: e.x, y: e.y - 50, text: 'BLOCKED', color: 0x9ab4d0 }); w.events.push({ type: 'sound', name: 'clang' });
      e.angry = true;
      if (pr.pierce > 3) { pr.hit.push(e.id); continue; }
      if (pr.kind === 'chip') endProjectile(w, pr, pr.x, pr.y, false);
      pr.dead = true; return;
    }
    if (pr.kind === 'chip' && !pr.parried) chipHitsBoss(w, e);
    const fx = pr.fx;
    const dealt = hurtEnemy(w, e, pr.damage, owner, fx?.critBonus ?? 0, fx?.critDamage ?? 0);
    if (fx && owner && !pr.proc) hitEffects(w, e, owner, fx, dealt);
    if (pr.knockback > 0 && !def.boss && !def.prop) {
      const sp = Math.hypot(pr.vx, pr.vy) || 1;
      e.kx += (pr.vx / sp) * pr.knockback; e.ky += (pr.vy / sp) * pr.knockback;
    }
    pr.hit.push(e.id);
    if (pr.pierce > 0) pr.pierce--; else { pr.dead = true; return; }
  }
}

function hitPlayers(w: World, pr: Projectile): void {
  for (const p of w.players) {
    if (p.dead || p.inSafeRoom) continue;
    const d = dist(pr.x, pr.y, p.x, p.y);
    if (p.parryT > 0 && !pr.unblockable && d < parryRadius(p) + pr.radius) {
      if (p.classId === 'slick') {
        // Slick's Focus soaks the shot up instead of sending it back
        addCount(p, 1);
        pr.dead = true;
        w.events.push({ type: 'absorb', x: pr.x, y: pr.y });
        return;
      }
      // parried: the shot is sent back where the player is aiming, faster and much harder
      const sp = Math.hypot(pr.vx, pr.vy) * PARRY.reflectSpeedMult, st = gunStats(p);
      pr.fromPlayer = true; pr.ownerId = p.id; pr.parried = true; pr.homing = 0; pr.effect = ''; pr.wave = 0;
      pr.vx = Math.cos(p.aim) * sp; pr.vy = Math.sin(p.aim) * sp;
      pr.damage = Math.max(pr.damage * PARRY.reflectDamageMult, st.damage * st.pellets * PARRY.reflectWeaponMult) * (1 + st.parryBonus);
      pr.life = 1.2; pr.bounces = 0; pr.hit = [];
      parrySuccess(w, p, false);
      return;
    }
    if (d > pr.radius + PLAYER.radius) continue;
    if (damagePlayer(w, p, pr.damage)) {
      if (pr.effect === 'slow') p.slowT = Math.max(p.slowT, 2.5);
      if (pr.effect === 'weak') p.weakT = Math.max(p.weakT, 6);
      pr.dead = true; return;
    }
  }
}

function endProjectile(w: World, pr: Projectile, x: number, y: number, wall: boolean): void {
  pr.dead = true;
  const owner = w.players.find((p) => p.id === pr.ownerId) ?? null;
  if (pr.explode > 0 && pr.fromPlayer) explodeAt(w, x, y, pr.explode, pr.damage, owner, pr.fx);
  if (pr.kind !== 'chip' || pr.chipValue <= 0 || pr.hit.length > 0) return;
  // chips thrown into a slot machine buy better luck (D19)
  const sx = x + Math.sign(pr.vx) * 14, sy = y + Math.sign(pr.vy) * 14;
  const slot = wall ? w.floor.props.find((q) => q.machine && Math.abs(q.x - sx) < TILE * 1.2 && Math.abs(q.y - sy) < TILE * 0.9) : null;
  if (slot) {
    slot.machine!.fed += pr.chipValue;
    w.events.push({ type: 'text', x: slot.x, y: slot.y - 70, text: 'THE MACHINE LIKES THAT  +LUCK', color: 0xffe14a }); w.events.push({ type: 'sound', name: 'coinIn' });
    return;
  }
  // a thrown chip that missed lands on the floor and can be picked back up
  // (only chips a player actually paid for: the High Roller's chip rings are worth nothing and leave nothing)
  const pk = spawnPickup(w, 'chips', x, y, pr.chipValue, undefined, 0);
  pk.vx = 0; pk.vy = 0;
}

export function stepShockwaves(w: World, dt: number): void {
  for (const s of w.shockwaves) {
    s.r += s.speed * dt;
    if (s.r >= s.maxR) { s.dead = true; continue; }
    for (const p of w.players) {
      if (p.dead || p.inSafeRoom || s.hit.includes(p.id)) continue;
      const d = dist(s.x, s.y, p.x, p.y);
      // the wave rolls along the floor: parry it, or dash through it
      if (Math.abs(d - s.r) > 16) continue;
      if (p.parryT > 0) { s.hit.push(p.id); parrySuccess(w, p, false); }
      else if (damagePlayer(w, p, s.damage)) s.hit.push(p.id);
    }
  }
}

/** Warning circles on the floor that go off, and the puddles / clouds they leave behind. */
export function stepZones(w: World, dt: number): void {
  for (const z of w.zones) {
    const touches = (x: number, y: number, r: number) => (z.w && z.h ? Math.abs(x - z.x) < z.w / 2 + r && Math.abs(y - z.y) < z.h / 2 + r : dist(z.x, z.y, x, y) < z.r + r);
    const inside = (p: Player) => !p.dead && !p.inSafeRoom && touches(p.x, p.y, z.w ? PLAYER.radius - 8 : PLAYER.radius - 4);
    const debuff = (p: Player) => {
      if (z.effect === 'slow') p.slowT = Math.max(p.slowT, z.effectTime);
      if (z.effect === 'weak') p.weakT = Math.max(p.weakT, z.effectTime);
    };
    if (z.delay > 0) {
      z.delay -= dt;
      if (z.delay > 0) continue;
      w.events.push({ type: 'zone', x: z.x, y: z.y, look: z.look });
      for (const p of w.players) if (inside(p) && damagePlayer(w, p, z.damage)) debuff(p);
      if (z.hitsEnemies) for (const e of w.enemies) if (!e.dead && touches(e.x, e.y, enemyRadius(e))) hurtEnemy(w, e, z.damage * 1.6, null, 0, 0, true);
      if (z.burst) for (let i = 0; i < z.burst.n; i++) { const a = (i / z.burst.n) * Math.PI * 2 + z.id; spawnProjectile(w, { kind: z.burst.kind, x: z.x, y: z.y, vx: Math.cos(a) * z.burst.speed, vy: Math.sin(a) * z.burst.speed, damage: z.burst.damage, radius: 7, life: 2.2 }); }
      if (z.life <= 0) z.dead = true;
      continue;
    }
    z.life -= dt;
    if (z.life <= 0) { z.dead = true; continue; }
    for (const p of w.players) {
      if (!inside(p) || p.dashT > 0) continue;
      debuff(p);
      if (z.tick > 0) damagePlayer(w, p, z.tick * PLAYER.hurtInvuln, true);
    }
  }
}

/** Laser beams: a thin warning line first, then they burn whatever they sweep across. Walls block them. */
export function stepBeams(w: World, dt: number): void {
  const f = w.floor;
  for (const b of w.beams) {
    const owner = w.enemies.find((e) => e.id === b.ownerId && !e.dead);
    if (!owner) { b.dead = true; continue; }
    if (b.delay > 0) b.delay -= dt;
    else { b.life -= dt; b.angle += b.turn * dt; if (b.life <= 0) { b.dead = true; continue; } }
    const ox = owner.x, oy = owner.y, cx = Math.cos(b.angle), cy = Math.sin(b.angle);
    b.reach = b.length;
    for (let d = 24; d < b.length; d += 12) if (tileHeight(tileAtWorld(f, ox + cx * d, oy + cy * d)) > 20) { b.reach = d; break; }
    if (b.delay > 0) continue;
    for (const p of w.players) {
      if (p.dead || p.inSafeRoom) continue;
      const along = Math.max(0, Math.min(b.reach, (p.x - ox) * cx + (p.y - oy) * cy));
      if (dist(p.x, p.y, ox + cx * along, oy + cy * along) < b.width / 2 + PLAYER.radius - 3) damagePlayer(w, p, b.damage);
    }
  }
}

export function stepPickups(w: World, dt: number): void {
  for (const pk of w.pickups) {
    pk.age += dt;
    const fr = Math.pow(0.02, dt);
    pk.vx *= fr; pk.vy *= fr;
    const nx = pk.x + pk.vx * dt, ny = pk.y + pk.vy * dt;
    if (tileHeight(tileAtWorld(w.floor, nx, ny)) < 20) { pk.x = nx; pk.y = ny; } else { pk.vx = 0; pk.vy = 0; }
    if (pk.kind === 'gear' || pk.kind === 'prize') continue; // picked up with E
    if (pk.age > DROPS.pickupLife) { pk.dead = true; continue; }
    if (pk.age < 0.35) continue;
    for (const p of w.players) {
      if (p.dead) continue;
      const d = dist(pk.x, pk.y, p.x, p.y);
      if (d < PLAYER.pickupRadius) {
        if (pk.kind === 'health' && p.hp >= p.maxHp) continue; // leave it for when it is needed
        pk.dead = true;
        if (pk.kind === 'chips') { p.chips += pk.value; w.stats.chipsEarned += pk.value; }
        else if (pk.kind === 'health') { if (w.floor.rule !== 'noheal') healPlayer(p, pk.value); }
        else if (pk.kind === 'ammo') {
          p.reserve += Math.round(gunStats(p).magSize * DROPS.ammoBoxMags);
          if (p.stash) p.stash.reserve += Math.round(effectiveStats(p.stash).magSize * DROPS.ammoBoxMags); // both guns
        }
        w.events.push({ type: 'pickup', kind: pk.kind, value: pk.value, playerId: p.id });
        break;
      } else if (d < PLAYER.magnetRadius || (pk.kind === 'chips' && w.floor.objectiveDone && d < 900)) {
        const pull = (d < PLAYER.magnetRadius ? 420 : 700) * dt; // once a boss falls the money comes to you
        pk.x += ((p.x - pk.x) / d) * pull; pk.y += ((p.y - pk.y) / d) * pull;
      }
    }
  }
}

/** The roulette ball, the flamingo and Lil' Croupier. */
export function stepPets(w: World, p: Player, dt: number): void {
  const st = gunStats(p), shot = st.damage * st.pellets;
  const balls = has(p, 'ball');
  p.orbitA += dt * 3.4;
  if (balls) for (const e of w.enemies) {
    if (e.dead || untouchable(e) || e.zapT > -0.35) continue;
    for (let i = 0; i < balls; i++) {
      const a = p.orbitA + (i / balls) * Math.PI * 2;
      if (dist(p.x + Math.cos(a) * 66, p.y + Math.sin(a) * 66, e.x, e.y) > enemyRadius(e) + 11) continue;
      e.zapT = 0.1; hurtEnemy(w, e, shot * 0.9, p);
      break;
    }
  }
  const birds = has(p, 'flamingo');
  p.petT -= dt; p.botT -= dt;
  if (birds && p.petT <= 0) {
    const e = nearestEnemy(w, p.x, p.y, 430);
    if (e) {
      p.petT = 1 / birds;
      const x = p.x - 34, y = p.y - 22, d = dist(x, y, e.x, e.y) || 1;
      spawnProjectile(w, { kind: 'feather', fromPlayer: true, ownerId: p.id, x, y, vx: ((e.x - x) / d) * 520, vy: ((e.y - y) / d) * 520, damage: shot * 0.8, radius: 6, life: 1, proc: true });
    }
  }
  if (st.croupier > 0 && p.botT <= 0) {
    const e = nearestEnemy(w, p.x, p.y, 430);
    if (e) {
      p.botT = 1 / Math.min(4, st.fireRate);
      const x = p.x + 34, y = p.y - 22, d = dist(x, y, e.x, e.y) || 1;
      spawnProjectile(w, { kind: 'pcard', look: 'cards', fromPlayer: true, ownerId: p.id, x, y, vx: ((e.x - x) / d) * 560, vy: ((e.y - y) / d) * 560, damage: shot * st.croupier, radius: 5, life: 1, proc: true });
    }
  }
  const churro = has(p, 'churro');
  if (churro) { p.regenT += dt * churro; if (p.regenT >= 1) { p.regenT -= 1; if (p.hp < p.maxHp && w.floor.rule !== 'noheal') p.hp = Math.min(p.maxHp, p.hp + 1); } }
}
