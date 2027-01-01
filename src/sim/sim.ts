// The game simulation: create a run, then call step() 60 times a second with each player's input.
// Nothing in here touches the screen, the keyboard or the mouse.

import { BLACKJACK, CASHIER, CHIP_DENOMS, CHIP_THROW, DASH, DEBUFFS, DROPS, ENDLESS, JACKPOT, JIMMY, KILL_REWARD, PARRY, SLICK, PLAYER, POPULATION, STASH, TILE, WEAPON_SLOTS } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { floorAt, THEMES } from '../data/floors';
import { GEAR_TUNING, WEAPON_BASES } from '../data/weapons';
import {
  addCount, blocked, chipIdxForValue, classFireRateMult, classSpeedMult, damagePlayer, dist, enemyRadius, explodeAt, healPlayer, hurtEnemy, moveBody, newId, parryRadius, parrySuccess, rngOf,
  spawnPickup, spawnProjectile, completeObjective, dropChips, hitCrack, luck,
} from './core';
import { blackjackMove, leaveTable } from './blackjack';
import { separateEnemies, spawnEnemy, stepEnemy } from './enemies';
import { applySpin, effectiveStats, gearName, makeGear, rollGear, rollSpin, spinCost, toggleLock } from './gear';
import { buildFloor, center, elevatorOf, inBossRoom, inVault, isSafeTile, randomOpenSpot, tileAtWorld, tileHeight } from './map';
import { T_SOLID, type Action, type Gear, type InputCmd, type Player, type Projectile, type Prop, type World } from './types';

export const STEP = 1 / 60;

export function createWorld(seed: number, classIds: string[] = ['kenny']): World {
  const w: World = {
    seed, time: 0, nextId: 1, floorIndex: 0, floor: null as never,
    players: [], enemies: [], projectiles: [], pickups: [], shockwaves: [], zones: [], beams: [],
    jackpot: { value: 0, target: JACKPOT.startTarget, count: 0 },
    events: [], status: 'playing', endT: 0,
    stats: { kills: 0, chipsEarned: 0, jackpots: 0, spins: 0, features: 0, hands: 0, parries: 0 },
  };
  classIds.forEach((c, i) => w.players.push(makePlayer(w, i, c)));
  enterFloor(w, 0);
  return w;
}

function makePlayer(w: World, id: number, classId: string): Player {
  const weapon = makeGear(newId(w), PLAYER.startWeapon, 0); // D23: a grey pistol
  return {
    id, classId, x: 0, y: 0, aim: -Math.PI / 2, moving: false,
    dashT: 0, dashCd: 0, dashX: 0, dashY: 0, parryT: 0, parryCd: 0, parryFlash: 0, slowT: 0, weakT: 0, tickT: 0,
    stash: null, switchT: 0, burstLeft: 0, burstT: 0, gunCharge: 0, bloom: 0,
    hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, chips: PLAYER.startChips, // D23: 500 chips
    weapon, mag: weapon.mag, reserve: weapon.reserve, reloadT: 0, fireCd: 0,
    chipIdx: 1, chargeT: 0, throwCd: 0, boostT: 0, boostStacks: 0, jackpotT: 0, invuln: 0, hurtT: 0,
    count: 0, focusOn: false, focusMax: 0, focusGot: 0, focusUses: 0, parryCdMax: PARRY.window + PARRY.cooldown, abilityKind: '', abilityT: 0,
    buzz: 0, cravingT: JIMMY.cravingTime, withdrawal: false,
    dead: false, menu: null, kills: 0, shots: 0, inSafeRoom: false, scrounging: false, bjBetIdx: BLACKJACK.defaultBetIdx, bj: null,
  };
}

export function enterFloor(w: World, index: number): void {
  const rng = rngOf(w);
  const def = floorAt(index, ENDLESS.levelsPerLap);
  for (const p of w.players) { leaveTable(w, p); p.bj = null; }
  w.floorIndex = index;
  w.floor = buildFloor(def, index, rng, { next: () => newId(w) });
  w.enemies = []; w.projectiles = []; w.pickups = []; w.shockwaves = []; w.zones = []; w.beams = [];
  const f = w.floor;
  w.players.forEach((p, i) => {
    p.x = f.spawn.x + (i - (w.players.length - 1) / 2) * 40; p.y = f.spawn.y;
    p.menu = null; p.chargeT = 0; p.inSafeRoom = false; p.dashT = 0; p.parryT = 0; p.slowT = 0; p.weakT = 0; p.gunCharge = 0;
    p.focusOn = false; p.focusUses = 0; p.abilityT = 0; p.abilityKind = ''; p.parryCd = Math.min(p.parryCd, 0);
    p.cravingT = JIMMY.cravingTime;
    if (def.kind !== 'fight') p.withdrawal = false; // rest floors are a breather for Jimmy too
  });
  f.spawnT = DROPS.mercyAmmoEvery;

  if (def.kind === 'fight') {
    populate(w);
    f.enemyTotal = w.enemies.length;
    // Jimmy can never bring more buzz onto a floor than the floor has enemies
    for (const p of w.players) p.buzz = Math.min(p.buzz, f.enemyTotal);
  } else completeObjective(w); // safe floors: the elevator is already open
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
      for (let i = 0; i < n; i++) place('bachelor', cx, cy, i, n, 90, level).bossRoom = true;
    }
  }

  // Loot in the dead ends and the vault. It waits there for as long as it takes.
  for (const s of f.stashes) {
    const from = w.pickups.length;
    if (s.vault) {
      dropChips(w, s.x, s.y, STASH.vaultChips + STASH.vaultChipsPerLevel * (level - 1), 90);
      // the best of a few rolls, so breaking in is never for a plain grey gun if it can be helped
      let gun = rollGear(newId(w), rng, luck(w, STASH.vaultLuck));
      for (let k = 1; k < STASH.vaultRolls; k++) { const g = rollGear(newId(w), rng, luck(w, STASH.vaultLuck)); if (g.rarity > gun.rarity) gun = g; }
      spawnPickup(w, 'gear', s.x, s.y, 0, gun, 0);
    } else {
      dropChips(w, s.x, s.y, STASH.nookChips + STASH.nookChipsPerLevel * (level - 1), 60);
      if (rng.chance(0.5)) spawnPickup(w, 'health', s.x, s.y, DROPS.healthAmount, undefined, 60); else spawnPickup(w, 'ammo', s.x, s.y, 1, undefined, 60);
    }
    for (const pk of w.pickups.slice(from)) pk.keep = true;
  }

  // Ordinary packs, spread across the hall and away from where you arrive
  const pool = THEMES[def.theme].enemyPool.filter((id) => (ENEMIES[id].minLevel ?? 1) <= level);
  const centers: { x: number; y: number }[] = [];
  // the maze's rooms first (that is where there is space for a fight), in random order; then anywhere
  const rooms = f.rooms.map((r) => ({ r, k: rng.next() })).sort((a, b) => a.k - b.k).map((q) => q.r);
  for (let k = 0; k < (def.packs ?? 0) && pool.length > 0; k++) {
    for (let tries = 0; tries < 80; tries++) {
      const r = tries < 20 ? rooms[0] : undefined;
      const s = r ? { x: center(r.tx + rng.int(2, Math.max(2, r.tw - 3))), y: center(r.ty + rng.int(1, Math.max(1, r.th - 2))) } : randomOpenSpot(f, rng);
      if (tries >= 20) rooms.shift();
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
    stepBossRoom(w, dt);
    stepDirector(w, dt);
    for (const e of w.enemies) if (!e.dead) stepEnemy(w, e, dt);
    separateEnemies(w);
  }
  stepProjectiles(w, dt);
  stepShockwaves(w, dt);
  stepZones(w, dt);
  stepBeams(w, dt);
  stepPickups(w, dt);
  stepProps(w, dt);
  w.enemies = w.enemies.filter((e) => !e.dead);
  w.projectiles = w.projectiles.filter((p) => !p.dead);
  w.pickups = w.pickups.filter((p) => !p.dead);
  w.shockwaves = w.shockwaves.filter((s) => !s.dead);
  w.zones = w.zones.filter((z) => !z.dead);
  w.beams = w.beams.filter((b) => !b.dead);
}

// ---------------------------------------------------------------- players

/** D15 — Slick. Space puts up FOCUS; F and G spend what it soaked up. */
function stepSlick(w: World, p: Player, cmd: InputCmd, dt: number): void {
  const f = w.floor;
  if (p.focusOn && p.parryT <= 0) {
    // the ring has run out: a Focus that caught nothing costs a long wait
    p.focusOn = false;
    const missed = p.focusGot === 0;
    p.parryCd = p.parryCdMax = missed ? SLICK.missCooldown : SLICK.cooldown;
    w.events.push({ type: 'focus', x: p.x, y: p.y, missed });
  }
  if (cmd.parry && !p.focusOn && p.parryCd <= 0 && !p.menu) {
    // each use on the same floor is shorter than the last
    p.focusMax = Math.max(SLICK.focusMinTime, SLICK.focusTime - SLICK.focusShrink * p.focusUses);
    p.parryT = p.focusMax;
    p.focusOn = true; p.focusGot = 0;
    w.events.push({ type: 'sound', name: 'parrySwing' });
    if (f.def.kind === 'fight') {
      p.focusUses++;
      if (p.focusUses % SLICK.heatLimit === 0) callSecurity(w, p);
    }
  }
  // hold F for a burst or G to heal; letting go spends the count in proportion to how long it was held
  const want = p.menu || p.count <= 0 ? '' : cmd.burstHeld ? 'burst' : cmd.healHeld ? 'heal' : '';
  if (want && (p.abilityKind === want || p.abilityT <= 0)) {
    p.abilityKind = want;
    p.abilityT = Math.min(SLICK.chargeTime, p.abilityT + dt);
  } else if (p.abilityT > 0) {
    const spent = Math.min(p.count, Math.max(1, Math.round(p.count * (p.abilityT / SLICK.chargeTime))));
    p.count -= spent;
    if (p.abilityKind === 'burst') {
      const st = effectiveStats(p.weapon);
      const per = Math.max(SLICK.burstMinPerCount, st.damage * st.pellets * SLICK.burstPerCount);
      explodeAt(w, p.x, p.y, SLICK.burstRadius, spent * per, p);
      w.events.push({ type: 'spend', x: p.x, y: p.y, kind: 'burst', amount: Math.round(spent * per) });
    } else {
      const heal = Math.round(spent * SLICK.healPerCount);
      healPlayer(p, heal);
      w.events.push({ type: 'spend', x: p.x, y: p.y, kind: 'heal', amount: heal });
    }
    p.abilityT = 0; p.abilityKind = '';
  }
}

/** Slick has leaned on Focus too much on this floor: three guards come for him and do not give up. */
function callSecurity(w: World, p: Player): void {
  const rng = rngOf(w), f = w.floor;
  const inRoom = inBossRoom(f, p.x, p.y);
  for (let i = 0; i < SLICK.guards; i++) {
    let x = p.x, y = p.y;
    for (let tries = 0; tries < 60; tries++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(tries < 40 ? 340 : 140, 520);
      const cx = p.x + Math.cos(a) * r, cy = p.y + Math.sin(a) * r;
      if (blocked(f, cx, cy, ENEMIES.security.radius + 4, 0, true) || isSafeTile(tileAtWorld(f, cx, cy)) || inVault(f, cx, cy) || inBossRoom(f, cx, cy) !== inRoom) continue;
      x = cx; y = cy; break;
    }
    const e = spawnEnemy(w, 'security', x, y, f.def.level ?? 1);
    e.hunt = true; e.angry = true; e.state = 'chase';
    w.events.push({ type: 'security', x, y });
  }
  w.events.push({ type: 'text', x: p.x, y: p.y - 70, text: 'SECURITY IS ON TO YOU!', color: 0xff5a5a });
}

/** D16 — Jimmy. The craving counts down on fight floors; a kill resets it (see killEnemy). */
function stepJimmy(w: World, p: Player, dt: number): void {
  const f = w.floor;
  if (f.def.kind !== 'fight' || p.withdrawal || p.menu) return; // menus stop the clock
  const inBossFight = f.bossAwake && !f.objectiveDone;
  p.cravingT -= dt * (inBossFight ? JIMMY.bossFightRate : 1);
  if (p.cravingT > 0) return;
  p.cravingT = 0;
  p.withdrawal = true;
  p.buzz = Math.floor(p.buzz * (1 - JIMMY.withdrawalBuzzLoss));
  w.events.push({ type: 'withdrawal', x: p.x, y: p.y });
}

function stepPlayer(w: World, p: Player, cmd: InputCmd, dt: number): void {
  p.invuln -= dt; p.hurtT -= dt; p.fireCd -= dt; p.throwCd -= dt; p.jackpotT -= dt;
  p.dashCd -= dt; p.parryCd -= dt; p.parryFlash -= dt; p.slowT -= dt; p.weakT -= dt; p.switchT -= dt; p.tickT -= dt;
  if (p.parryT > 0) p.parryT -= dt;
  if (p.boostT > 0) { p.boostT -= dt; if (p.boostT <= 0) p.boostStacks = 0; }
  if (p.dead || w.status !== 'playing') { p.moving = false; p.chargeT = 0; p.dashT = 0; p.parryT = 0; return; }
  const f = w.floor;
  const boost = p.boostStacks / KILL_REWARD.maxStacks;

  // --- move, dash
  let mx = cmd.moveX, my = cmd.moveY;
  const ml = Math.hypot(mx, my);
  p.moving = ml > 0.1;
  if (p.moving) { mx /= ml; my /= ml; }
  if (Math.hypot(cmd.aimX - p.x, cmd.aimY - p.y) > 4) p.aim = Math.atan2(cmd.aimY - p.y, cmd.aimX - p.x);
  if (cmd.dash && p.dashCd <= 0 && p.dashT <= 0 && !p.menu) {
    // dash the way you are moving, or the way you are aiming if standing still
    p.dashX = p.moving ? mx : Math.cos(p.aim); p.dashY = p.moving ? my : Math.sin(p.aim);
    p.dashT = DASH.time; p.dashCd = DASH.cooldown;
    p.invuln = Math.max(p.invuln, DASH.invuln);
    w.events.push({ type: 'dash', x: p.x, y: p.y });
  }
  if (p.dashT > 0) {
    p.dashT -= dt;
    // dashing into a cracked wall smashes it
    hitCrack(w, p.x + p.dashX * (PLAYER.radius + 14), p.y + p.dashY * (PLAYER.radius + 14), true);
    moveBody(f, p, p.dashX * DASH.speed * dt, p.dashY * DASH.speed * dt, PLAYER.radius, 0, false);
  } else if (p.moving) {
    const speed = PLAYER.speed * classSpeedMult(p) * (1 + KILL_REWARD.speedBonus * boost) * (p.chargeT > 0 || p.gunCharge > 0 ? 0.75 : 1) * (p.slowT > 0 ? DEBUFFS.slowMult : 1);
    moveBody(f, p, mx * speed * dt, my * speed * dt, PLAYER.radius, 0, false);
  }

  // --- parry
  if (p.classId === 'slick') stepSlick(w, p, cmd, dt);
  else if (cmd.parry && p.parryCd <= 0 && !p.menu) {
    p.parryT = PARRY.window;
    p.parryCd = p.parryCdMax = PARRY.window + PARRY.cooldown;
    w.events.push({ type: 'sound', name: 'parrySwing' });
  }
  if (p.classId === 'jimmy') stepJimmy(w, p, dt);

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

  // --- second weapon slot
  if (cmd.switchWeapon && p.stash && p.burstLeft === 0) switchWeapon(w, p);

  // --- menus (gear slot machine, cashier)
  if (p.menu) {
    const prop = f.props.find((q) => q.id === p.menu!.propId);
    if (!prop || dist(p.x, p.y, prop.x, prop.y) > PLAYER.interactRadius + 40) closeMenu(w, p);
  }
  for (const a of cmd.actions) doAction(w, p, a);
  if (cmd.interact) interact(w, p);

  // --- gun
  const base = WEAPON_BASES[p.weapon.baseId];
  const st = effectiveStats(p.weapon);
  if (p.mag > st.magSize) p.mag = st.magSize;
  if (!cmd.fire && p.bloom > 0) p.bloom = Math.max(0, p.bloom - (base.bloom?.recover ?? 1) * dt);
  const ready = !p.menu && p.switchT <= 0;
  if (p.burstLeft > 0) {
    // the rest of a burst fires by itself
    p.burstT -= dt;
    if (p.burstT <= 0) {
      if (p.mag > 0) { fireGun(w, p, st, 1); p.burstLeft--; p.burstT = base.burst?.gap ?? 0.07; } else p.burstLeft = 0;
    }
  } else if (p.reloadT > 0) {
    p.gunCharge = 0;
    p.reloadT -= dt;
    if (p.reloadT <= 0) {
      if (p.scrounging) p.mag = st.magSize; // out of spare ammo: a slow, free magazine of loose rounds
      else { const take = Math.min(st.magSize - p.mag, p.reserve); p.mag += take; p.reserve -= take; }
      p.scrounging = false;
    }
  } else if ((cmd.reload && p.mag < st.magSize && (p.reserve > 0 || p.mag === 0)) || (p.mag === 0 && cmd.fire && p.gunCharge <= 0)) {
    p.scrounging = p.reserve === 0;
    p.reloadT = st.reloadTime * (p.scrounging ? DROPS.scroungeReloadMult : 1);
    p.gunCharge = 0;
    w.events.push({ type: 'sound', name: 'reload' });
  } else if (base.charge) {
    // charge guns: hold to charge, release to fire
    if (cmd.fire && ready && p.mag > 0 && p.fireCd <= 0) p.gunCharge = Math.min(base.charge.time, p.gunCharge + dt);
    else if (p.gunCharge > 0) {
      const k = p.gunCharge / base.charge.time;
      p.fireCd = 1 / (st.fireRate * classFireRateMult(p) * (1 + KILL_REWARD.fireRateBonus * boost));
      fireGun(w, p, st, base.charge.minMult + (1 - base.charge.minMult) * k, k >= 1);
      p.gunCharge = 0;
    }
  } else if (cmd.fire && p.fireCd <= 0 && ready && p.mag > 0) {
    p.fireCd = 1 / (st.fireRate * classFireRateMult(p) * (1 + KILL_REWARD.fireRateBonus * boost));
    fireGun(w, p, st, 1);
    if (base.burst) { p.burstLeft = base.burst.count - 1; p.burstT = base.burst.gap; }
  }
  p.weapon.mag = p.mag; p.weapon.reserve = p.reserve;

  // --- chips as a weapon (D21): hold to wind up, release to throw
  if (cmd.throwHeld && !p.menu && p.throwCd <= 0 && p.chips > 0) {
    p.chargeT += dt;
  } else if (p.chargeT > 0) {
    throwChip(w, p);
    p.chargeT = 0;
  }
}

function fireGun(w: World, p: Player, st: ReturnType<typeof effectiveStats>, mult: number, full = false): void {
  const rng = rngOf(w);
  const base = WEAPON_BASES[p.weapon.baseId];
  p.mag--; p.shots++;
  if (!st.broken) {
    // scaled by magazine size so every kind of gun lasts about the same number of magazines
    p.weapon.durability = Math.max(0, p.weapon.durability - GEAR_TUNING.wearPerShot * st.wearMult * (12 / base.magSize));
    if (p.weapon.durability <= 0) w.events.push({ type: 'text', x: p.x, y: p.y - 50, text: 'GUN BROKEN!', color: 0xff5a5a });
  }
  const mx = p.x + Math.cos(p.aim) * 18, my = p.y + Math.sin(p.aim) * 18;
  const spread = st.spread + p.bloom;
  if (base.bloom) p.bloom = Math.min(base.bloom.max, p.bloom + base.bloom.perShot);
  const kind: Projectile['kind'] = base.explode ? 'shell' : base.charge ? 'rail' : base.id === 'cards' ? 'pcard' : 'bullet';
  for (let i = 0; i < st.pellets; i++) {
    const a = p.aim + rng.range(-spread, spread);
    const speed = st.bulletSpeed * (st.pellets > 1 ? rng.range(0.85, 1.1) : 1);
    spawnProjectile(w, {
      kind, look: base.id, fromPlayer: true, ownerId: p.id, x: mx, y: my,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      damage: st.damage * mult, radius: st.bulletRadius, life: st.range, pierce: st.pierce, bounces: st.bounces,
      knockback: st.knockback, explode: st.explodeRadius, charged: full,
    });
  }
  w.events.push({ type: 'shot', x: mx, y: my, weapon: p.weapon.baseId });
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
    kind: 'chip', fromPlayer: true, ownerId: p.id, x: p.x + Math.cos(p.aim) * 16, y: p.y + Math.sin(p.aim) * 16,
    vx: Math.cos(p.aim) * speed, vy: Math.sin(p.aim) * speed,
    damage: d.damage * (charged ? CHIP_THROW.chargedDamageMult : 1), radius: 6, life: CHIP_THROW.range,
    pierce: charged ? CHIP_THROW.chargedPierce : 0, chipValue: d.value, chipIdx: idx, charged,
  });
  w.events.push({ type: 'chipThrow', x: p.x, y: p.y, charged });
}

/** Put the gun in your hands into the other slot and take out the other one. */
function switchWeapon(w: World, p: Player): void {
  const other = p.stash!;
  p.weapon.mag = p.mag; p.weapon.reserve = p.reserve;
  p.stash = p.weapon;
  equip(p, other);
  w.events.push({ type: 'sound', name: 'switch' });
}

function equip(p: Player, g: Gear): void {
  p.weapon = g;
  p.mag = Math.min(g.mag, effectiveStats(g).magSize); p.reserve = g.reserve;
  p.reloadT = 0; p.scrounging = false; p.gunCharge = 0; p.bloom = 0; p.burstLeft = 0;
  p.switchT = WEAPON_SLOTS.switchTime;
}

/** What is the player standing next to that E would use? Also used by the screen to show the prompt. */
export function interactTarget(w: World, p: Player): { prop?: Prop; gearPickupId?: number; label: string } | null {
  let best: { prop?: Prop; gearPickupId?: number; label: string } | null = null, bd = Infinity;
  for (const q of w.pickups) {
    if (q.kind !== 'gear' || q.dead) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < 44 && d < bd) { bd = d; best = { gearPickupId: q.id, label: p.stash ? `swap your ${gearName(p.weapon)} for the ${gearName(q.gear!)}` : `pick up the ${gearName(q.gear!)} (second slot)` }; }
  }
  for (const q of w.floor.props) {
    const d = dist(p.x, p.y, q.x, q.y) - 20;
    if (d > PLAYER.interactRadius || d >= bd) continue;
    if (q.kind === 'slot') { bd = d; best = { prop: q, label: 'use the GEAR SLOT MACHINE' }; }
    else if (q.kind === 'cashier') { bd = d; best = { prop: q, label: 'talk to the CASHIER' }; }
    else if (q.kind === 'blackjack') { bd = d; best = { prop: q, label: 'play BLACKJACK' }; }
    else if (q.kind === 'elevator' && q.open) { bd = d; best = { prop: q, label: w.floor.def.kind === 'club' ? 'use the ELEVATOR: cash out, or keep climbing' : 'ride the elevator UP' }; }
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
    // from the Ballers Club you choose: cash out and end the run, or keep climbing (endless mode)
    if (w.floor.def.kind === 'club') { p.menu = { kind: 'elevator', propId: prop.id }; w.events.push({ type: 'sound', name: 'menu' }); }
    else enterFloor(w, w.floorIndex + 1);
  }
}

function closeMenu(w: World, p: Player): void {
  if (p.menu?.kind === 'blackjack') leaveTable(w, p);
  p.menu = null;
}

/** Pick a gun up off the floor. With a free slot you keep both; otherwise the gun in your hands is dropped. */
function swapWeapon(w: World, p: Player, g: Gear): void {
  const old = p.weapon;
  old.mag = p.mag; old.reserve = p.reserve;
  if (!p.stash) p.stash = old;
  else {
    const drop = spawnPickup(w, 'gear', p.x, p.y + 30, 0, old, 0);
    drop.vx = 0; drop.vy = 0;
  }
  equip(p, g);
  w.events.push({ type: 'pickup', kind: 'gear', value: g.rarity, playerId: p.id });
}

function doAction(w: World, p: Player, a: Action): void {
  if (a.type === 'closeMenu') { closeMenu(w, p); return; }
  if (!p.menu) return;
  const prop = w.floor.props.find((q) => q.id === p.menu!.propId);
  if (!prop) return;
  const deny = () => w.events.push({ type: 'sound', name: 'deny' });
  if (a.type === 'elevator') {
    if (p.menu.kind !== 'elevator') return;
    p.menu = null;
    if (a.choice === 'cashOut') { w.status = 'won'; w.endT = 0.8; }
    else enterFloor(w, w.floorIndex + 1);
    return;
  }
  if (a.type === 'lock' && p.menu.kind === 'slot') {
    if ((prop.spinT ?? 0) > 0) return;
    toggleLock(p.weapon, a.what, a.index);
    w.events.push({ type: 'sound', name: 'lock' });
  } else if (a.type === 'spin' && p.menu.kind === 'slot') {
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
      if (p.stash) p.stash.reserve += effectiveStats(p.stash).magSize * CASHIER.ammoMags; // both guns are topped up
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
        p.mag = Math.min(p.mag, effectiveStats(p.weapon).magSize);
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
  if (needy && !w.pickups.some((k) => k.kind === 'ammo' && inBossRoom(f, k.x, k.y))) {
    const pk = spawnPickup(w, 'ammo', needy.x, needy.y, 1, undefined, 260);
    pk.age = -0.6; // give it a moment to scatter before it can be grabbed
  }
}

/** The boss fight starts when a player walks properly into the boss room. The doorway seals until it is over. */
function stepBossRoom(w: World, dt: number): void {
  const f = w.floor, br = f.bossRoom;
  if (!br || f.objectiveDone) return;
  if (f.bossAwake) { f.fightT += dt; return; }
  const first = w.players.find((p) => !p.dead && inBossRoom(f, p.x, p.y) && p.y < (br.ty + br.th - 1) * TILE);
  if (!first) return;
  f.bossAwake = true; f.fightT = 0;
  for (const i of f.gate) f.tiles[i] = T_SOLID;
  f.gateClosed = true;
  // nobody gets left outside
  for (const p of w.players) if (!p.dead && p !== first && !inBossRoom(f, p.x, p.y)) { p.x = first.x; p.y = first.y; p.menu = null; }
  const boss = w.enemies.find((e) => e.bossRoom && (ENEMIES[e.type].boss || ENEMIES[e.type].miniBoss));
  for (const e of w.enemies) if (e.bossRoom) e.angry = true;
  w.events.push({ type: 'bossRoomEntered', boss: boss?.type ?? 'groom' });
}

function stepProjectiles(w: World, dt: number): void {
  const f = w.floor;
  for (const pr of w.projectiles) {
    if (pr.dead) continue;
    if (pr.homing > 0 && !pr.fromPlayer) {
      // steer gently toward the nearest player
      let tgt: Player | null = null, bd = Infinity;
      for (const p of w.players) { const d = dist(pr.x, pr.y, p.x, p.y); if (!p.dead && !p.inSafeRoom && d < bd) { bd = d; tgt = p; } }
      if (tgt) {
        const cur = Math.atan2(pr.vy, pr.vx), want = Math.atan2(tgt.y - pr.y, tgt.x - pr.x);
        let da = want - cur; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        const na = cur + Math.max(-pr.homing * dt, Math.min(pr.homing * dt, da)), sp = Math.hypot(pr.vx, pr.vy);
        pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp;
      }
    }
    const wasSafe = isSafeTile(tileAtWorld(f, pr.x, pr.y));
    const ox = pr.x, oy = pr.y;
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    pr.life -= dt;
    const t = tileAtWorld(f, pr.x, pr.y);
    // safe rooms: nothing flies in or out
    if (isSafeTile(t) !== wasSafe) { endProjectile(w, pr, ox, oy); continue; }
    if (tileHeight(t) > 20) {
      if (pr.fromPlayer && hitCrack(w, pr.x, pr.y, pr.charged)) { endProjectile(w, pr, ox, oy); continue; }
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
        if (dist(pr.x, pr.y, e.x, e.y - 6) > pr.radius + enemyRadius(e) + 4) continue;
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
        if (pr.explode > 0) { endProjectile(w, pr, pr.x, pr.y); break; }
        const st = owner ? effectiveStats(owner.weapon) : null;
        const gun = pr.kind !== 'chip' && !pr.parried;
        hurtEnemy(w, e, pr.damage, owner, gun && st ? st.critBonus : 0);
        if (owner && st && gun && st.vampire > 0) healPlayer(owner, st.vampire);
        if (pr.knockback > 0 && !def.boss && !def.miniBoss) {
          const sp = Math.hypot(pr.vx, pr.vy) || 1;
          e.kx += (pr.vx / sp) * pr.knockback; e.ky += (pr.vy / sp) * pr.knockback;
        }
        pr.hit.push(e.id);
        if (pr.pierce > 0) pr.pierce--; else { pr.dead = true; break; }
      }
    } else {
      for (const p of w.players) {
        if (p.dead || p.inSafeRoom) continue;
        const d = dist(pr.x, pr.y, p.x, p.y);
        if (p.parryT > 0 && !pr.unblockable && p.classId === 'slick' && d < parryRadius(p) + pr.radius) {
          // Slick's Focus soaks the shot up instead of sending it back
          addCount(p, 1);
          pr.dead = true;
          w.events.push({ type: 'absorb', x: pr.x, y: pr.y });
          break;
        }
        if (p.parryT > 0 && !pr.unblockable && d < parryRadius(p) + pr.radius) {
          // parried: the shot is sent back where the player is aiming, faster and much harder
          const sp = Math.hypot(pr.vx, pr.vy) * PARRY.reflectSpeedMult;
          const st = effectiveStats(p.weapon);
          pr.fromPlayer = true; pr.ownerId = p.id; pr.parried = true; pr.homing = 0; pr.effect = '';
          pr.vx = Math.cos(p.aim) * sp; pr.vy = Math.sin(p.aim) * sp;
          pr.damage = Math.max(pr.damage * PARRY.reflectDamageMult, st.damage * st.pellets * PARRY.reflectWeaponMult);
          pr.life = 1.2; pr.bounces = 0; pr.hit = [];
          parrySuccess(w, p, false);
          break;
        }
        if (d > pr.radius + PLAYER.radius) continue;
        if (damagePlayer(w, p, pr.damage)) {
          if (pr.effect === 'slow') p.slowT = Math.max(p.slowT, 2.5);
          if (pr.effect === 'weak') p.weakT = Math.max(p.weakT, 6);
          pr.dead = true; break;
        }
      }
    }
  }
}

function endProjectile(w: World, pr: Projectile, x: number, y: number): void {
  pr.dead = true;
  if (pr.explode > 0 && pr.fromPlayer) explodeAt(w, x, y, pr.explode, pr.damage, w.players.find((p) => p.id === pr.ownerId) ?? null);
  // a thrown chip that missed lands on the floor and can be picked back up
  // (only chips a player actually paid for: the High Roller's chip rings are worth nothing and leave nothing)
  if (pr.kind === 'chip' && pr.chipValue > 0 && pr.hit.length === 0) {
    const pk = spawnPickup(w, 'chips', x, y, pr.chipValue, undefined, 0);
    pk.vx = 0; pk.vy = 0;
  }
}

function stepShockwaves(w: World, dt: number): void {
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
function stepZones(w: World, dt: number): void {
  for (const z of w.zones) {
    const inside = (p: Player) => !p.dead && !p.inSafeRoom && dist(z.x, z.y, p.x, p.y) < z.r + PLAYER.radius - 4;
    const debuff = (p: Player) => {
      if (z.effect === 'slow') p.slowT = Math.max(p.slowT, z.effectTime);
      if (z.effect === 'weak') p.weakT = Math.max(p.weakT, z.effectTime);
    };
    if (z.delay > 0) {
      z.delay -= dt;
      if (z.delay > 0) continue;
      w.events.push({ type: 'zone', x: z.x, y: z.y, look: z.look });
      for (const p of w.players) if (inside(p) && damagePlayer(w, p, z.damage)) debuff(p);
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
function stepBeams(w: World, dt: number): void {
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

function stepPickups(w: World, dt: number): void {
  for (const pk of w.pickups) {
    pk.age = pk.keep ? Math.min(1, pk.age + dt) : pk.age + dt;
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
        else if (pk.kind === 'ammo') {
          p.reserve += Math.round(effectiveStats(p.weapon).magSize * DROPS.ammoBoxMags);
          if (p.stash) p.stash.reserve += Math.round(effectiveStats(p.stash).magSize * DROPS.ammoBoxMags); // both guns
        }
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
