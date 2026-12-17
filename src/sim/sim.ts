// The game simulation: create a run, then call step() 60 times a second with each player's input.
// Nothing in here touches the screen, the keyboard or the mouse.

import { BLACKJACK, CASHIER, CHIP_DENOMS, CHIP_THROW, DROPS, FALL, JACKPOT, KILL_REWARD, PLAYER, POPULATION, TILE } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { RUN_FLOORS, THEMES } from '../data/floors';
import { GEAR_TUNING, WEAPON_BASES } from '../data/weapons';
import {
  blocked, chipIdxForValue, damagePlayer, dist, groundHeight, healPlayer, hurtEnemy, moveBody, newId, rngOf,
  spawnPickup, spawnProjectile, completeObjective,
} from './core';
import { blackjackMove, leaveTable } from './blackjack';
import { separateEnemies, spawnEnemy, stepEnemy } from './enemies';
import { applySpin, effectiveStats, makeGear, rollSpin, spinCost } from './gear';
import { buildFloor, center, elevatorOf, inBossRoom, isSafeTile, randomOpenSpot, tileAtWorld, tileHeight } from './map';
import type { Action, Gear, InputCmd, Player, Projectile, Prop, World } from './types';

export const STEP = 1 / 60;

export function createWorld(seed: number, classIds: string[] = ['kenny']): World {
  const w: World = {
    seed, time: 0, nextId: 1, floorIndex: 0, floor: null as never,
    players: [], enemies: [], projectiles: [], pickups: [], shockwaves: [],
    jackpot: { value: 0, target: JACKPOT.startTarget, count: 0 },
    events: [], status: 'playing', endT: 0,
    stats: { kills: 0, chipsEarned: 0, jackpots: 0, spins: 0, features: 0, hands: 0 },
  };
  classIds.forEach((c, i) => w.players.push(makePlayer(w, i, c)));
  enterFloor(w, 0);
  return w;
}

function makePlayer(w: World, id: number, classId: string): Player {
  const weapon = makeGear(newId(w), PLAYER.startWeapon, 0); // D23: a grey pistol
  const st = effectiveStats(weapon);
  return {
    id, classId, x: 0, y: 0, z: 0, vz: 0, peakZ: 0, boostedFall: false, onGround: true, aim: -Math.PI / 2, moving: false,
    hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, chips: PLAYER.startChips, // D23: 500 chips
    weapon, mag: st.magSize, reserve: WEAPON_BASES[weapon.baseId].startReserve, reloadT: 0, fireCd: 0,
    chipIdx: 1, chargeT: 0, throwCd: 0, boostT: 0, boostStacks: 0, jackpotT: 0, invuln: 0, hurtT: 0,
    dead: false, menu: null, kills: 0, shots: 0, inSafeRoom: false, scrounging: false, bjBetIdx: BLACKJACK.defaultBetIdx, bj: null,
  };
}

export function enterFloor(w: World, index: number): void {
  const rng = rngOf(w);
  const def = RUN_FLOORS[index];
  for (const p of w.players) { leaveTable(w, p); p.bj = null; }
  w.floorIndex = index;
  w.floor = buildFloor(def, index, rng, { next: () => newId(w) });
  w.enemies = []; w.projectiles = []; w.pickups = []; w.shockwaves = [];
  const f = w.floor;
  w.players.forEach((p, i) => {
    p.x = f.spawn.x + (i - (w.players.length - 1) / 2) * 40; p.y = f.spawn.y;
    p.z = 0; p.vz = 0; p.onGround = true; p.menu = null; p.chargeT = 0; p.inSafeRoom = false;
  });
  f.spawnT = DROPS.mercyAmmoEvery;

  if (def.kind === 'fight') populate(w);
  else completeObjective(w); // safe floors: the elevator is already open
  w.events.push({ type: 'floor', index });
}

/** Place every enemy the floor will ever have. Nothing respawns. */
function populate(w: World): void {
  const rng = rngOf(w);
  const f = w.floor, def = f.def;
  const level = def.level ?? 1;
  const place = (type: string, cx: number, cy: number, i: number, n: number, radius: number, lvl: number) => {
    const a = (i / Math.max(1, n)) * Math.PI * 2;
    let x = cx + Math.cos(a) * radius, y = cy + Math.sin(a) * radius;
    if (blocked(f, x, y, ENEMIES[type].radius + 2, 0, true)) { x = cx; y = cy; }
    return spawnEnemy(w, type, x, y, lvl);
  };

  // D4 — security is always posted outside a bathroom
  for (const b of f.bathrooms) {
    const doorX = b.side === 'west' ? b.tx + b.tw + 2 : b.tx - 3;
    spawnEnemy(w, 'security', center(doorX), center(b.ty + 3), level);
  }

  // The boss room
  const br = f.bossRoom;
  if (br && def.boss) {
    const cx = (br.tx + br.tw / 2) * TILE, cy = (br.ty + br.th / 2 - 1) * TILE;
    const boss = spawnEnemy(w, def.boss, cx, cy, def.bossLevel ?? level);
    boss.bossRoom = true;
    if (def.boss === 'groom') {
      const n = def.partySize ?? 4;
      for (let i = 0; i < n; i++) place('bachelor', cx, cy, i, n, 80, level).bossRoom = true;
    }
  }

  // Ordinary packs, spread across the hall and away from where you arrive
  const pool = THEMES[def.theme].enemyPool;
  const centers: { x: number; y: number }[] = [];
  for (let k = 0; k < (def.packs ?? 0) && pool.length > 0; k++) {
    for (let tries = 0; tries < 80; tries++) {
      const s = randomOpenSpot(f, rng);
      if (dist(s.x, s.y, f.spawn.x, f.spawn.y) < POPULATION.minDistFromSpawn) continue;
      if (centers.some((c) => dist(c.x, c.y, s.x, s.y) < POPULATION.packSpacing)) continue;
      if (blocked(f, s.x, s.y, 20, 0, true)) continue;
      if (br && dist(s.x, s.y, br.doorX, br.doorY) < POPULATION.packSpacing) continue; // leave the boss room door clear
      centers.push(s);
      const n = rng.int(POPULATION.packMin, POPULATION.packMax);
      for (let i = 0; i < n; i++) {
        const type = rng.weighted(pool, (id) => ENEMIES[id].spawnWeight);
        place(type, s.x, s.y, i, n, 46, level + (rng.chance(POPULATION.eliteChance) ? 1 : 0));
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- step

export function step(w: World, inputs: Record<number, InputCmd>, dt = STEP): void {
  if (w.status !== 'playing') { w.endT -= dt; }
  w.time += dt;
  w.floor.time += dt;
  for (const p of w.players) {
    const cmd = inputs[p.id];
    if (cmd) stepPlayer(w, p, cmd, dt);
  }
  if (w.status === 'playing') {
    stepDirector(w, dt);
    for (const e of w.enemies) if (!e.dead) stepEnemy(w, e, dt);
    separateEnemies(w);
  }
  stepProjectiles(w, dt);
  stepShockwaves(w, dt);
  stepPickups(w, dt);
  stepProps(w, dt);
  w.enemies = w.enemies.filter((e) => !e.dead);
  w.projectiles = w.projectiles.filter((p) => !p.dead);
  w.pickups = w.pickups.filter((p) => !p.dead);
  w.shockwaves = w.shockwaves.filter((s) => !s.dead);
}

// ---------------------------------------------------------------- players

function stepPlayer(w: World, p: Player, cmd: InputCmd, dt: number): void {
  p.invuln -= dt; p.hurtT -= dt; p.fireCd -= dt; p.throwCd -= dt; p.jackpotT -= dt;
  if (p.boostT > 0) { p.boostT -= dt; if (p.boostT <= 0) p.boostStacks = 0; }
  if (p.dead || w.status !== 'playing') { p.moving = false; p.chargeT = 0; return; }
  const f = w.floor;
  const st = effectiveStats(p.weapon);
  const boost = p.boostStacks / KILL_REWARD.maxStacks;

  // --- move
  let mx = cmd.moveX, my = cmd.moveY;
  const ml = Math.hypot(mx, my);
  p.moving = ml > 0.1;
  if (p.moving) {
    mx /= ml; my /= ml;
    const speed = PLAYER.speed * (1 + KILL_REWARD.speedBonus * boost) * (p.chargeT > 0 ? 0.75 : 1);
    moveBody(f, p, mx * speed * dt, my * speed * dt, PLAYER.radius, p.z, false);
  }
  if (Math.hypot(cmd.aimX - p.x, cmd.aimY - p.y) > 4) p.aim = Math.atan2(cmd.aimY - p.y, cmd.aimX - p.x);

  // --- height: jumping, landing, fall damage
  const ground = groundHeight(f, p.x, p.y);
  if (cmd.jump && p.onGround) {
    p.vz = PLAYER.jumpVelocity; p.onGround = false; p.peakZ = p.z; p.boostedFall = false;
    w.events.push({ type: 'sound', name: 'jump' });
  }
  if (p.onGround && p.z > ground + 0.5) { p.onGround = false; p.vz = 0; p.peakZ = p.z; }
  if (!p.onGround) {
    p.vz -= PLAYER.gravity * dt;
    p.z += p.vz * dt;
    p.peakZ = Math.max(p.peakZ, p.z);
    if (p.z <= ground) {
      const drop = p.peakZ - ground;
      p.z = ground; p.vz = 0; p.onGround = true;
      w.events.push({ type: 'land', x: p.x, y: p.y });
      if (drop > FALL.safeDrop) {
        const was = p.invuln; p.invuln = 0;
        damagePlayer(w, p, (drop - FALL.safeDrop) * FALL.damagePerPixel * (p.boostedFall ? FALL.boostedReduction : 1));
        p.invuln = Math.max(was, p.invuln);
      }
      p.boostedFall = false;
    }
  } else p.z = ground;

  // --- bathrooms: safe room + Pac-Man wrap (D3)
  const tile = tileAtWorld(f, p.x, p.y);
  p.inSafeRoom = isSafeTile(tile);
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  const here = f.wraps.find((wr) => wr.tx === tx && wr.ty === ty);
  if (here) {
    const other = f.wraps.find((wr) => wr !== here);
    if (other) {
      p.x = center(other.tx + (other.side === 'west' ? 1 : -1));
      p.y = center(other.ty);
      p.inSafeRoom = isSafeTile(tileAtWorld(f, p.x, p.y));
      p.invuln = Math.max(p.invuln, 0.6);
      w.events.push({ type: 'wrap', playerId: p.id });
    }
  }

  // --- chip selection
  if (cmd.chipNext) p.chipIdx = (p.chipIdx + 1) % CHIP_DENOMS.length;
  if (cmd.chipPrev) p.chipIdx = (p.chipIdx + CHIP_DENOMS.length - 1) % CHIP_DENOMS.length;

  // --- menus (gear slot machine, cashier)
  if (p.menu) {
    const prop = f.props.find((q) => q.id === p.menu!.propId);
    if (!prop || dist(p.x, p.y, prop.x, prop.y) > PLAYER.interactRadius + 40) closeMenu(w, p);
  }
  for (const a of cmd.actions) doAction(w, p, a);
  if (cmd.interact) interact(w, p);

  // --- gun
  if (p.mag > st.magSize) p.mag = st.magSize;
  if (p.reloadT > 0) {
    p.reloadT -= dt;
    if (p.reloadT <= 0) {
      if (p.scrounging) p.mag = st.magSize; // out of spare ammo: a slow, free magazine of loose rounds
      else { const take = Math.min(st.magSize - p.mag, p.reserve); p.mag += take; p.reserve -= take; }
      p.scrounging = false;
    }
  } else if ((cmd.reload && p.mag < st.magSize && (p.reserve > 0 || p.mag === 0)) || (p.mag === 0 && cmd.fire)) {
    p.scrounging = p.reserve === 0;
    p.reloadT = st.reloadTime * (p.scrounging ? DROPS.scroungeReloadMult : 1);
    w.events.push({ type: 'sound', name: 'reload' });
  } else if (cmd.fire && p.fireCd <= 0 && !p.menu && p.mag > 0) {
    fireGun(w, p, st, boost);
  }

  // --- chips as a weapon (D21): hold to wind up, release to throw
  if (cmd.throwHeld && !p.menu && p.throwCd <= 0 && p.chips > 0) {
    p.chargeT += dt;
  } else if (p.chargeT > 0) {
    throwChip(w, p);
    p.chargeT = 0;
  }
}

function fireGun(w: World, p: Player, st: ReturnType<typeof effectiveStats>, boost: number): void {
  const rng = rngOf(w);
  p.mag--; p.shots++;
  p.fireCd = 1 / (st.fireRate * (1 + KILL_REWARD.fireRateBonus * boost));
  if (!st.broken) {
    p.weapon.durability = Math.max(0, p.weapon.durability - GEAR_TUNING.wearPerShot * st.wearMult);
    if (p.weapon.durability <= 0) w.events.push({ type: 'text', x: p.x, y: p.y - 50, text: 'GUN BROKEN!', color: 0xff5a5a });
  }
  const mx = p.x + Math.cos(p.aim) * 18, my = p.y + Math.sin(p.aim) * 18;
  for (let i = 0; i < st.pellets; i++) {
    const a = p.aim + rng.range(-st.spread, st.spread);
    spawnProjectile(w, {
      kind: 'bullet', fromPlayer: true, ownerId: p.id, x: mx, y: my, z: p.z + 12,
      vx: Math.cos(a) * st.bulletSpeed, vy: Math.sin(a) * st.bulletSpeed,
      damage: st.damage, radius: 4, life: 1.1, pierce: st.pierce, bounces: st.bounces,
    });
  }
  w.events.push({ type: 'shot', x: mx, y: my - p.z, weapon: p.weapon.baseId });
}

function throwChip(w: World, p: Player): void {
  // use the selected chip, or the biggest one you can afford below it
  let idx = p.chipIdx;
  while (idx > 0 && CHIP_DENOMS[idx].value > p.chips) idx--;
  const d = CHIP_DENOMS[idx];
  if (d.value > p.chips) return;
  const charged = p.chargeT >= CHIP_THROW.chargeTime;
  p.chips -= d.value;
  p.throwCd = CHIP_THROW.cooldown;
  const speed = CHIP_THROW.speed * (charged ? CHIP_THROW.chargedSpeedMult : 1);
  spawnProjectile(w, {
    kind: 'chip', fromPlayer: true, ownerId: p.id, x: p.x + Math.cos(p.aim) * 16, y: p.y + Math.sin(p.aim) * 16, z: p.z + 12,
    vx: Math.cos(p.aim) * speed, vy: Math.sin(p.aim) * speed,
    damage: d.damage * (charged ? CHIP_THROW.chargedDamageMult : 1), radius: 6, life: CHIP_THROW.range,
    pierce: charged ? CHIP_THROW.chargedPierce : 0, chipValue: d.value, chipIdx: idx, charged,
  });
  w.events.push({ type: 'chipThrow', x: p.x, y: p.y, charged });
}

/** What is the player standing next to that E would use? Also used by the screen to show the prompt. */
export function interactTarget(w: World, p: Player): { prop?: Prop; gearPickupId?: number; label: string } | null {
  let best: { prop?: Prop; gearPickupId?: number; label: string } | null = null, bd = Infinity;
  for (const q of w.pickups) {
    if (q.kind !== 'gear' || q.dead) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < 44 && d < bd) { bd = d; best = { gearPickupId: q.id, label: 'swap weapon' }; }
  }
  for (const q of w.floor.props) {
    const d = dist(p.x, p.y, q.x, q.y) - 20;
    if (d > PLAYER.interactRadius || d >= bd) continue;
    if (q.kind === 'slot') { bd = d; best = { prop: q, label: 'use the GEAR SLOT MACHINE' }; }
    else if (q.kind === 'cashier') { bd = d; best = { prop: q, label: 'talk to the CASHIER' }; }
    else if (q.kind === 'blackjack') { bd = d; best = { prop: q, label: 'play BLACKJACK' }; }
    else if (q.kind === 'elevator' && q.open) { bd = d; best = { prop: q, label: w.floorIndex >= RUN_FLOORS.length - 1 ? 'CASH OUT and end the run' : 'ride the elevator UP' }; }
  }
  return best;
}

function interact(w: World, p: Player): void {
  if (p.menu) { closeMenu(w, p); return; }
  const t = interactTarget(w, p);
  if (!t) return;
  if (t.gearPickupId !== undefined) {
    const pk = w.pickups.find((q) => q.id === t.gearPickupId)!;
    swapWeapon(w, p, pk.gear!);
    pk.dead = true;
    return;
  }
  const prop = t.prop!;
  if (prop.kind === 'slot' || prop.kind === 'cashier' || prop.kind === 'blackjack') {
    p.menu = { kind: prop.kind, propId: prop.id };
    w.events.push({ type: 'sound', name: 'menu' });
  } else if (prop.kind === 'elevator') {
    if (w.floorIndex < RUN_FLOORS.length - 1) enterFloor(w, w.floorIndex + 1);
    else { w.status = 'won'; w.endT = 0.8; } // cashing out of the Ballers Club ends the run
  }
}

function closeMenu(w: World, p: Player): void {
  if (p.menu?.kind === 'blackjack') leaveTable(w, p);
  p.menu = null;
}

function swapWeapon(w: World, p: Player, g: Gear): void {
  const old = p.weapon;
  const frac = p.reserve / WEAPON_BASES[old.baseId].startReserve;
  p.weapon = g;
  p.mag = effectiveStats(g).magSize;
  p.reserve = Math.round(frac * WEAPON_BASES[g.baseId].startReserve);
  p.reloadT = 0; p.scrounging = false;
  const drop = spawnPickup(w, 'gear', p.x, p.y + 30, 0, old, 0);
  drop.vx = 0; drop.vy = 0;
  w.events.push({ type: 'pickup', kind: 'gear', value: g.rarity, playerId: p.id });
}

function doAction(w: World, p: Player, a: Action): void {
  if (a.type === 'closeMenu') { closeMenu(w, p); return; }
  if (!p.menu) return;
  const prop = w.floor.props.find((q) => q.id === p.menu!.propId);
  if (!prop) return;
  const deny = () => w.events.push({ type: 'sound', name: 'deny' });
  if (a.type === 'spin' && p.menu.kind === 'slot') {
    // D25 — the equipped weapon is "in" the machine; pay chips, the reels spin
    if ((prop.spinT ?? 0) > 0) return;
    const cost = spinCost(p.weapon);
    if (p.chips < cost) return void deny();
    p.chips -= cost;
    w.stats.spins++;
    prop.pending = rollSpin(p.weapon, rngOf(w));
    prop.spinT = GEAR_TUNING.spinTime;
    prop.spinPlayer = p.id;
    w.events.push({ type: 'spinStart', propId: prop.id });
  } else if (a.type === 'blackjack' && p.menu.kind === 'blackjack') {
    blackjackMove(w, p, a.move);
  } else if (a.type === 'buy' && p.menu.kind === 'cashier') {
    // D20 — chips for health, ammo and durability repairs
    const st = effectiveStats(p.weapon);
    if (a.item === 'health') {
      if (p.chips < CASHIER.healthPrice || p.hp >= p.maxHp) return void deny();
      p.chips -= CASHIER.healthPrice; healPlayer(p, CASHIER.healthAmount);
    } else if (a.item === 'ammo') {
      if (p.chips < CASHIER.ammoPrice) return void deny();
      p.chips -= CASHIER.ammoPrice; p.reserve += st.magSize * CASHIER.ammoMags;
    } else {
      const cost = repairCost(p.weapon);
      if (cost <= 0 || p.chips < cost) return void deny();
      p.chips -= cost; p.weapon.durability = GEAR_TUNING.maxDurability;
    }
    w.events.push({ type: 'sound', name: 'buy' });
  }
}

export function repairCost(g: Gear): number {
  return Math.ceil((GEAR_TUNING.maxDurability - g.durability) * CASHIER.repairPricePerPoint);
}

// ---------------------------------------------------------------- everything else

function stepProps(w: World, dt: number): void {
  for (const prop of w.floor.props) {
    if (prop.kind !== 'slot' || !prop.spinT || prop.spinT <= 0) continue;
    prop.spinT -= dt;
    if (prop.spinT <= 0) {
      prop.spinT = 0;
      const p = w.players.find((q) => q.id === prop.spinPlayer);
      const r = prop.pending;
      prop.pending = null;
      if (p && r) {
        applySpin(p.weapon, r);
        prop.lastFeature = r.feature;
        if (r.feature) w.stats.features++;
        w.events.push({ type: 'spinEnd', propId: prop.id, feature: r.feature });
      }
    }
  }
}

/** Safety net: during a boss fight, a player with no spare ammo gets an ammo box now and then. */
function stepDirector(w: World, dt: number): void {
  const f = w.floor;
  if (!f.bossAwake || f.objectiveDone) return;
  f.spawnT -= dt;
  if (f.spawnT > 0) return;
  f.spawnT = DROPS.mercyAmmoEvery;
  const needy = w.players.find((p) => !p.dead && p.reserve === 0 && inBossRoom(f, p.x, p.y));
  if (needy && !w.pickups.some((k) => k.kind === 'ammo')) {
    const pk = spawnPickup(w, 'ammo', needy.x, needy.y, 1, undefined, 260);
    pk.age = -0.6; // give it a moment to scatter before it can be grabbed
  }
}

function stepProjectiles(w: World, dt: number): void {
  const f = w.floor;
  for (const pr of w.projectiles) {
    if (pr.dead) continue;
    const wasSafe = isSafeTile(tileAtWorld(f, pr.x, pr.y));
    const ox = pr.x, oy = pr.y;
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    pr.life -= dt;
    const t = tileAtWorld(f, pr.x, pr.y);
    // safe rooms: nothing flies in or out
    if (isSafeTile(t) !== wasSafe) { endProjectile(w, pr, ox, oy); continue; }
    if (tileHeight(t) > 20) {
      if (pr.bounces > 0) {
        pr.bounces--;
        // work out which side we hit and flip that direction
        if (tileHeight(tileAtWorld(f, ox + pr.vx * dt, oy)) > 20) pr.vx = -pr.vx;
        if (tileHeight(tileAtWorld(f, ox, oy + pr.vy * dt)) > 20) pr.vy = -pr.vy;
        pr.x = ox; pr.y = oy;
      } else { endProjectile(w, pr, ox, oy); continue; }
    }
    if (pr.life <= 0) { endProjectile(w, pr, pr.x, pr.y); continue; }

    if (pr.fromPlayer) {
      const owner = w.players.find((p) => p.id === pr.ownerId) ?? null;
      for (const e of w.enemies) {
        if (e.dead || pr.hit.includes(e.id)) continue;
        const def = ENEMIES[e.type];
        if (dist(pr.x, pr.y, e.x, e.y - 6) > pr.radius + def.radius + 4) continue;
        if (e.type === 'pitboss' && e.state === 'counter') {
          // D29 — countered! The hit is thrown straight back.
          const ai = def.ai;
          const tgt = owner ?? w.players[0];
          const d = dist(e.x, e.y, tgt.x, tgt.y) || 1;
          spawnProjectile(w, {
            kind: 'reflect', x: e.x, y: e.y, vx: ((tgt.x - e.x) / d) * ai.reflectSpeed, vy: ((tgt.y - e.y) / d) * ai.reflectSpeed,
            damage: pr.charged ? ai.reflectChargedDamage : ai.reflectDamage, radius: 7, life: 2,
          });
          w.events.push({ type: 'counter', x: e.x, y: e.y });
          pr.dead = true;
          break;
        }
        const st = owner ? effectiveStats(owner.weapon) : null;
        hurtEnemy(w, e, pr.damage, owner, pr.kind === 'bullet' && st ? st.critBonus : 0);
        if (owner && st && pr.kind === 'bullet' && st.vampire > 0) healPlayer(owner, st.vampire);
        pr.hit.push(e.id);
        if (pr.pierce > 0) pr.pierce--; else { pr.dead = true; break; }
      }
    } else {
      for (const p of w.players) {
        if (p.dead || p.inSafeRoom) continue;
        // enemy shots fly low: jump over them
        if (p.z > 18) continue;
        if (dist(pr.x, pr.y, p.x, p.y) > pr.radius + PLAYER.radius) continue;
        if (damagePlayer(w, p, pr.damage)) { pr.dead = true; break; }
      }
    }
  }
}

function endProjectile(w: World, pr: Projectile, x: number, y: number): void {
  pr.dead = true;
  // a thrown chip that missed lands on the floor and can be picked back up
  if (pr.kind === 'chip' && pr.hit.length === 0) {
    const pk = spawnPickup(w, 'chips', x, y, pr.chipValue, undefined, 0);
    pk.vx = 0; pk.vy = 0;
  }
}

function stepShockwaves(w: World, dt: number): void {
  for (const s of w.shockwaves) {
    s.r += s.speed * dt;
    if (s.r >= s.maxR) { s.dead = true; continue; }
    for (const p of w.players) {
      if (p.dead || s.hit.includes(p.id)) continue;
      const d = dist(s.x, s.y, p.x, p.y);
      // the wave rolls along the floor: jump over it
      if (Math.abs(d - s.r) < 16 && p.z < 10) { if (damagePlayer(w, p, s.damage)) s.hit.push(p.id); }
    }
  }
}

function stepPickups(w: World, dt: number): void {
  for (const pk of w.pickups) {
    pk.age += dt;
    const fr = Math.pow(0.02, dt);
    pk.vx *= fr; pk.vy *= fr;
    const nx = pk.x + pk.vx * dt, ny = pk.y + pk.vy * dt;
    if (tileHeight(tileAtWorld(w.floor, nx, ny)) < 20) { pk.x = nx; pk.y = ny; } else { pk.vx = 0; pk.vy = 0; }
    if (pk.kind === 'gear') continue; // gear is picked up with E
    if (pk.age > DROPS.pickupLife) { pk.dead = true; continue; }
    if (pk.age < 0.35) continue;
    for (const p of w.players) {
      if (p.dead) continue;
      const d = dist(pk.x, pk.y, p.x, p.y);
      if (d < PLAYER.pickupRadius) {
        pk.dead = true;
        if (pk.kind === 'chips') { p.chips += pk.value; w.stats.chipsEarned += pk.value; }
        else if (pk.kind === 'health') healPlayer(p, pk.value);
        else if (pk.kind === 'ammo') p.reserve += Math.round(effectiveStats(p.weapon).magSize * DROPS.ammoBoxMags);
        w.events.push({ type: 'pickup', kind: pk.kind, value: pk.value, playerId: p.id });
        break;
      } else if (d < PLAYER.magnetRadius) {
        const pull = 420 * dt;
        pk.x += ((p.x - pk.x) / d) * pull; pk.y += ((p.y - pk.y) / d) * pull;
      }
    }
  }
}

export { chipIdxForValue, elevatorOf };
