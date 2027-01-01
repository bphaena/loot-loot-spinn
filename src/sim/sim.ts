// The game simulation: create a run, then call step() 60 times a second with each player's input.
// Nothing in here touches the screen, the keyboard or the mouse.

import { BLACKJACK, CASHIER, CHIP_DENOMS, CHIP_THROW, DASH, DEBUFFS, DROPS, econ, ELITES, ENDLESS, JACKPOT, JIMMY, KILL_REWARD, LAP, PARRY, SLICK, PLAYER, POPULATION, price, TILE, WEAPON_SLOTS } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { floorDef, stopOf, THEMES, themeChoices } from '../data/floors';
import { HOUSE_RULES } from '../data/rules';
import { MACHINES } from '../data/machines';
import { SAMPLES, sampleById } from '../data/samples';
import { GEAR_TUNING, PARTS, SLOT_NAMES, WEAPON_BASES, type EffectiveStats } from '../data/weapons';
import { spawnEnemy } from './ai';
import { blackjackMove, leaveTable } from './blackjack';
import { charmStats, fireRateMult, giveCharm, gunStats, has, speedMult } from './charms';
import { boardCoaster, ridePlayer, stepCoaster } from './coaster';
import { blocked, chipIdxForValue, completeObjective, dist, enemyRadius, explodeAt, healPlayer, hurtEnemy, moveBody, newId, rngOf, spawnPickup, spawnProjectile, untouchable } from './core';
import { afterDeaths, separateEnemies, stepEnemy } from './enemies';
import { stepBeams, stepPets, stepPickups, stepProjectiles, stepShockwaves, stepZones } from './flying';
import { effectiveStats, gearName, makeGear, refreshGear } from './gear';
import { machineAction, newPots, spotNear, stepMachines } from './machines';
import { buildFloor, center, elevatorOf, isSafeTile, randomOpenSpot, sideRoomAt, tileAtWorld } from './map';
import { Rng } from './rng';
import { stepBossRoom, stepDirector, stepRoulette, stepSideRooms, stepSpots } from './rooms';
import { T_COLD, type Action, type Gear, type InputCmd, type Player, type Projectile, type Prop, type World } from './types';

export const STEP = 1 / 60;

export function createWorld(seed: number, classIds: string[] = ['kenny']): World {
  const w: World = {
    seed, time: 0, nextId: 1, floorIndex: 0, floor: null as never,
    players: [], enemies: [], projectiles: [], pickups: [], shockwaves: [], zones: [], beams: [],
    visited: [], side: null, beaten: 0, frozen: false,
    jackpot: { value: 0, target: JACKPOT.startTarget, count: 0 }, pots: newPots(new Rng(seed * 31 + 7)),
    events: [], status: 'playing', endT: 0,
    stats: { kills: 0, chipsEarned: 0, jackpots: 0, spins: 0, features: 0, hands: 0, parries: 0, biggestWin: 0, losses: 0 },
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
    charms: {}, charmVer: 0, bonusHp: 0, losses: 0, picks: [], shotN: 0, fresh: false, streak: 0, streakT: 0, pokerT: 0, calmT: 0, moveT: 0,
    orbitA: 0, petT: 0, botT: 0, regenT: 0, dashHit: [], kx: 0, ky: 0, sample: '', sampleT: 0, lit: false, hatT: 0, seenT: 0,
  };
}

/** Arrive on a floor. `theme` is where the player chose to go; without it one of the possible themes is picked. */
export function enterFloor(w: World, index: number, theme?: string): void {
  const rng = rngOf(w);
  for (const p of w.players) { leaveTable(w, p); p.bj = null; }
  if (stopOf(index) === 0) w.visited = [];
  const choices = themeChoices(index, w.visited);
  const th = theme && (choices.includes(theme) || !choices.length) ? theme : rng.pick(choices);
  w.visited.push(th);
  const def = floorDef(index, th, ENDLESS);
  w.floorIndex = index;
  w.floor = buildFloor(def, index, rng, { next: () => newId(w) });
  w.enemies = []; w.projectiles = []; w.pickups = []; w.shockwaves = []; w.zones = []; w.beams = []; w.side = null;
  const f = w.floor;
  // endless mode: a House Rule on every floor where people fight
  if (index >= LAP && (def.kind === 'fight' || def.kind === 'penthouse')) f.rule = rng.pick(HOUSE_RULES).id;
  // where the elevator will offer to go from here: never more than two, never the same place twice
  f.next = themeChoices(index + 1, stopOf(index + 1) === 0 ? [] : w.visited);
  while (f.next.length > 2) f.next.splice(rng.int(0, f.next.length - 1), 1);
  w.players.forEach((p, i) => {
    p.x = f.spawn.x + (i - (w.players.length - 1) / 2) * 40; p.y = f.spawn.y;
    p.menu = null; p.chargeT = 0; p.inSafeRoom = false; p.dashT = 0; p.parryT = 0; p.slowT = 0; p.weakT = 0; p.gunCharge = 0; p.kx = p.ky = 0;
    p.focusOn = false; p.focusUses = 0; p.abilityT = 0; p.abilityKind = ''; p.parryCd = Math.min(p.parryCd, 0);
    p.cravingT = JIMMY.cravingTime; p.sampleT = 0; p.lit = false; p.aim = -Math.PI / 2;
    if (def.kind === 'rest' || def.kind === 'club') p.withdrawal = false; // rest floors are a breather for Jimmy too
  });
  f.spawnT = DROPS.mercyAmmoEvery;

  if (def.kind === 'fight' || def.kind === 'penthouse') {
    populate(w);
    f.enemyTotal = w.enemies.length;
    // Jimmy can never bring more buzz onto a floor than the floor has enemies
    for (const p of w.players) p.buzz = Math.min(p.buzz, Math.max(12, f.enemyTotal));
  } else completeObjective(w); // safe floors: the elevator is already open
  w.events.push({ type: 'floor', index });
}

/** Place every enemy the floor will ever have. Nothing respawns. */
function populate(w: World): void {
  const rng = rngOf(w);
  const f = w.floor, def = f.def, level = def.level;
  const place = (type: string, cx: number, cy: number, i: number, n: number, radius: number, lvl: number, elite = '') => {
    const a = (i / Math.max(1, n)) * Math.PI * 2;
    let x = cx + Math.cos(a) * radius, y = cy + Math.sin(a) * radius;
    if (blocked(f, x, y, ENEMIES[type].radius + 2, 0, true)) { x = cx; y = cy; }
    return spawnEnemy(w, type, x, y, lvl, elite);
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
    spawnEnemy(w, def.boss, cx, cy, level).bossRoom = true;
    if (def.boss === 'groom') for (let i = 0; i < 4; i++) place('bachelor', cx, cy, i, 4, 90, level).bossRoom = true;
    if (def.boss === 'bigcasino') for (let i = 0; i < ENEMIES.bigcasino.ai.guards; i++) place('riot', cx, cy + 60, i, 2, 110, level).bossRoom = true;
  }

  // Ordinary packs, spread across the hall and away from where you arrive
  const pool = THEMES[def.theme].pool, ids = Object.keys(pool);
  const centers: { x: number; y: number }[] = [];
  const packs = Math.round(def.packs * (f.rule === 'crowd' ? 1.5 : 1));
  const eliteOdds = (POPULATION.eliteChance + POPULATION.eliteChancePerFloor * w.floorIndex) * (f.rule === 'elite' ? 3 : 1) * (w.floorIndex === 0 ? 0 : 1);
  // the first few packs stand guard over the slot machines out on the floor
  const watched = f.props.filter((q) => q.machine && !sideRoomAt(f, q.x, q.y) && !isSafeTile(tileAtWorld(f, q.x, q.y + TILE)) && dist(q.x, q.y, f.spawn.x, f.spawn.y) > POPULATION.minDistFromSpawn);
  for (let k = 0; k < packs && ids.length > 0; k++) {
    const post = k < def.guards && watched.length ? watched.splice(rng.int(0, watched.length - 1), 1)[0] : null;
    for (let tries = 0; tries < 80; tries++) {
      const a = rng.range(0, Math.PI * 2), s = post && tries < 40 ? { x: post.x + Math.cos(a) * POPULATION.guardDist, y: post.y + Math.sin(a) * POPULATION.guardDist } : randomOpenSpot(f, rng);
      if (dist(s.x, s.y, f.spawn.x, f.spawn.y) < POPULATION.minDistFromSpawn) continue;
      if (centers.some((c) => dist(c.x, c.y, s.x, s.y) < POPULATION.packSpacing)) continue;
      if (blocked(f, s.x, s.y, 20, 0, true)) continue;
      if (br && dist(s.x, s.y, br.doorX, br.doorY) < POPULATION.packSpacing) continue; // leave the boss room door clear
      centers.push(s);
      const n = rng.int(def.packMin, def.packMax) + (post ? POPULATION.guardExtra : 0);
      for (let i = 0; i < n; i++) {
        const type = rng.weighted(ids, (id) => pool[id]);
        place(type, s.x, s.y, i, n, 46, level + (rng.chance(POPULATION.levelUpChance) ? 1 : 0), (post && i === 0 && w.floorIndex > 0) || rng.chance(eliteOdds) ? rng.pick(Object.keys(ELITES).filter((id) => id !== 'champ')) : '');
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- step

/** Is this player busy with a machine, a menu or a prize? */
const busy = (p: Player) => !!p.menu || p.picks.length > 0;

export function step(w: World, inputs: Record<number, InputCmd>, dt = STEP): void {
  if (w.status !== 'playing') { w.endT -= dt; }
  // While everyone is at a machine, in a menu or choosing a prize, the fight waits. The machines keep spinning.
  const alive = w.players.filter((p) => !p.dead);
  w.frozen = w.status === 'playing' && alive.length > 0 && alive.every(busy);
  if (w.frozen) {
    for (const p of alive) { const cmd = inputs[p.id]; if (cmd) stepMenus(w, p, cmd); }
    stepMachines(w, dt);
    return;
  }
  w.time += dt;
  w.floor.time += dt;
  for (const p of w.players) {
    const cmd = inputs[p.id];
    if (cmd) stepPlayer(w, p, cmd, dt);
  }
  if (w.status === 'playing') {
    if (w.floor.coaster) stepCoaster(w, dt);
    else {
      stepBossRoom(w, dt);
      stepSideRooms(w, dt);
      stepRoulette(w, dt);
      stepSpots(w, dt);
      stepDirector(w, dt);
      for (const e of w.enemies.slice()) if (!e.dead) stepEnemy(w, e, dt);
      separateEnemies(w);
    }
  }
  stepProjectiles(w, dt);
  stepShockwaves(w, dt);
  stepZones(w, dt);
  stepBeams(w, dt);
  stepPickups(w, dt);
  stepMachines(w, dt);
  afterDeaths(w);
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
    if (f.def.kind === 'fight' || f.def.kind === 'penthouse') {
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
      const st = gunStats(p);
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

/** Slick has leaned on Focus too much on this floor: guards come for him and do not give up. */
function callSecurity(w: World, p: Player): void {
  for (let i = 0; i < SLICK.guards; i++) {
    const s = spotNear(w, p, 340, 520, ENEMIES.security.radius);
    const e = spawnEnemy(w, 'security', s.x, s.y, w.floor.def.level);
    e.hunt = true; e.angry = true; e.state = 'chase';
    w.events.push({ type: 'security', x: s.x, y: s.y });
  }
  w.events.push({ type: 'text', x: p.x, y: p.y - 70, text: 'SECURITY IS ON TO YOU!', color: 0xff5a5a });
}

/** D16 — Jimmy. The craving counts down on fight floors; a kill resets it (see killEnemy). */
function stepJimmy(w: World, p: Player, dt: number): void {
  const f = w.floor;
  if ((f.def.kind !== 'fight' && f.def.kind !== 'penthouse') || p.withdrawal || p.menu) return; // menus stop the clock
  const inBossFight = f.bossAwake && !f.objectiveDone;
  p.cravingT -= dt * (inBossFight ? JIMMY.bossFightRate : 1);
  if (p.cravingT > 0) return;
  p.cravingT = 0;
  p.withdrawal = true;
  p.buzz = Math.floor(p.buzz * (1 - JIMMY.withdrawalBuzzLoss));
  w.events.push({ type: 'withdrawal', x: p.x, y: p.y });
}

/** Things a player can do whether or not the world is waiting for them. */
function stepMenus(w: World, p: Player, cmd: InputCmd): void {
  if (p.menu) {
    const prop = w.floor.props.find((q) => q.id === p.menu!.propId);
    if (!prop || dist(p.x, p.y, prop.x, prop.y) > PLAYER.interactRadius + 60) closeMenu(w, p);
  }
  if (cmd.switchWeapon && p.stash && p.burstLeft === 0 && !w.floor.coaster && !spinning(w, p)) switchWeapon(w, p);
  for (const a of cmd.actions) doAction(w, p, a);
  if (cmd.interact && !p.picks.length) interact(w, p);
}
/** The gun is inside a machine right now, so it cannot be swapped. */
function spinning(w: World, p: Player): boolean {
  const m = p.menu && w.floor.props.find((q) => q.id === p.menu!.propId)?.machine;
  return !!m && (m.phase === 'spin' || m.phase === 'offer');
}

function stepPlayer(w: World, p: Player, cmd: InputCmd, dt: number): void {
  p.invuln -= dt; p.hurtT -= dt; p.fireCd -= dt; p.throwCd -= dt; p.jackpotT -= dt; p.pokerT -= dt; p.sampleT -= dt; p.seenT += dt;
  p.dashCd -= dt; p.parryCd -= dt; p.parryFlash -= dt; p.slowT -= dt; p.weakT -= dt; p.switchT -= dt; p.tickT -= dt;
  if (p.parryT > 0) p.parryT -= dt;
  if (p.boostT > 0) { p.boostT -= dt; if (p.boostT <= 0) p.boostStacks = 0; }
  if (p.streakT > 0) { p.streakT -= dt; if (p.streakT <= 0) p.streak = 0; }
  if (p.dead || w.status !== 'playing') { p.moving = false; p.chargeT = 0; p.dashT = 0; p.parryT = 0; return; }
  const f = w.floor, stats = charmStats(p);
  const boost = p.boostStacks / KILL_REWARD.maxStacks;
  const free = !busy(p);

  if (Math.hypot(cmd.aimX - p.x, cmd.aimY - p.y) > 4) p.aim = Math.atan2(cmd.aimY - p.y, cmd.aimX - p.x);
  if (f.coaster) ridePlayer(w, p, cmd, dt);
  else movePlayer(w, p, cmd, dt, boost, free, stats.dashCd);

  // --- parry
  const st = gunStats(p);
  if (p.classId === 'slick') stepSlick(w, p, cmd, dt);
  else if (cmd.parry && p.parryCd <= 0 && free) {
    p.parryT = PARRY.window * (st.parryBonus > 0 ? 1.35 : 1);
    p.parryCd = p.parryCdMax = PARRY.window + PARRY.cooldown;
    w.events.push({ type: 'sound', name: 'parrySwing' });
  }
  if (p.classId === 'jimmy') stepJimmy(w, p, dt);
  if (!f.coaster) stepPets(w, p, dt);

  // --- bathrooms: safe room + Pac-Man wrap (D3)
  p.inSafeRoom = isSafeTile(tileAtWorld(f, p.x, p.y));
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

  stepMenus(w, p, cmd);
  if (w.floor !== f) return; // rode the elevator
  stepGun(w, p, cmd, dt, boost, free);

  // --- chips as a weapon (D21): hold to wind up, release to throw
  if (cmd.throwHeld && free && p.throwCd <= 0 && p.chips > 0 && !f.coaster) p.chargeT += dt;
  else if (p.chargeT > 0) { throwChip(w, p); p.chargeT = 0; }
}

function movePlayer(w: World, p: Player, cmd: InputCmd, dt: number, boost: number, free: boolean, dashCd: number): void {
  const f = w.floor;
  let mx = cmd.moveX, my = cmd.moveY;
  const ml = Math.hypot(mx, my);
  p.moving = ml > 0.1 && free;
  if (ml > 0.1) { mx /= ml; my /= ml; }
  const chased = (w.floor.bossAwake && !w.floor.objectiveDone) || w.enemies.some((e) => !e.dead && e.state !== 'idle' && e.state !== 'guard' && e.state !== 'return' && !ENEMIES[e.type].prop && Math.abs(e.x - p.x) < 620 && Math.abs(e.y - p.y) < 480);
  p.calmT = chased || w.floor.coaster ? 0 : p.calmT + dt;
  p.moveT = p.moving || p.dashT > 0 ? p.moveT + dt : 0;
  // being shoved or reeled in
  if (Math.abs(p.kx) + Math.abs(p.ky) > 4) {
    moveBody(f, p, p.kx * dt, p.ky * dt, PLAYER.radius, 0, false);
    const fr = Math.pow(0.006, dt); p.kx *= fr; p.ky *= fr;
  }
  if (cmd.dash && p.dashCd <= 0 && p.dashT <= 0 && free) {
    // dash the way you are moving, or the way you are aiming if standing still
    p.dashX = p.moving ? mx : Math.cos(p.aim); p.dashY = p.moving ? my : Math.sin(p.aim);
    p.dashT = DASH.time; p.dashCd = DASH.cooldown * dashCd; p.dashHit = []; p.kx = p.ky = 0;
    p.invuln = Math.max(p.invuln, DASH.invuln);
    w.events.push({ type: 'dash', x: p.x, y: p.y });
  }
  if (p.dashT > 0) {
    p.dashT -= dt;
    moveBody(f, p, p.dashX * DASH.speed * dt, p.dashY * DASH.speed * dt, PLAYER.radius, 0, false);
    // steak knives and cocktail umbrellas
    const st = gunStats(p), cut = st.dashHit + has(p, 'umbrella') * 1.8;
    if (cut > 0) for (const e of w.enemies) {
      if (e.dead || untouchable(e) || p.dashHit.includes(e.id) || dist(e.x, e.y, p.x, p.y) > enemyRadius(e) + 30) continue;
      p.dashHit.push(e.id);
      hurtEnemy(w, e, st.damage * st.pellets * cut, p, st.critBonus, st.critDamage);
      w.events.push({ type: 'sound', name: 'knife' });
    }
  } else if (p.moving) {
    const cold = tileAtWorld(f, p.x, p.y) === T_COLD;
    const speed = PLAYER.speed * speedMult(p) * (p.calmT > PLAYER.calmAfter ? PLAYER.calmSpeed : 1) * (1 + KILL_REWARD.speedBonus * boost) * (p.chargeT > 0 || p.gunCharge > 0 ? 0.75 : 1) * (p.slowT > 0 || cold ? DEBUFFS.slowMult : 1);
    moveBody(f, p, mx * speed * dt, my * speed * dt, PLAYER.radius, 0, false);
  }
}

function stepGun(w: World, p: Player, cmd: InputCmd, dt: number, boost: number, free: boolean): void {
  const base = WEAPON_BASES[p.weapon.baseId];
  const st = gunStats(p);
  if (p.mag > st.magSize) p.mag = st.magSize;
  if (!cmd.fire && p.bloom > 0) p.bloom = Math.max(0, p.bloom - (base.bloom?.recover ?? 1) * dt);
  const ready = free && p.switchT <= 0;
  const rate = st.fireRate * fireRateMult(p) * (1 + KILL_REWARD.fireRateBonus * boost) * (1 + st.streak * p.streak);
  if (p.burstLeft > 0) {
    // the rest of a burst fires by itself
    p.burstT -= dt;
    if (p.burstT <= 0) {
      if (p.mag > 0) { fireGun(w, p, st, 1); p.burstLeft--; p.burstT = base.burst?.gap ?? 0.07; } else p.burstLeft = 0;
    }
  } else if (p.reloadT > 0) {
    p.gunCharge = 0;
    p.reloadT -= dt;
    if (p.reloadT <= 0) reloaded(w, p, st);
  } else if ((cmd.reload && p.mag < st.magSize && (p.reserve > 0 || p.mag === 0)) || (p.mag === 0 && cmd.fire && p.gunCharge <= 0)) {
    p.scrounging = p.reserve === 0;
    p.reloadT = st.reloadTime * (p.scrounging ? DROPS.scroungeReloadMult : 1);
    p.gunCharge = 0;
    w.events.push({ type: 'sound', name: 'reload' });
  } else if (base.charge) {
    // charge guns: hold to charge, release to fire
    if (cmd.fire && ready && p.mag > 0 && p.fireCd <= 0) p.gunCharge = Math.min(base.charge.time, p.gunCharge + dt * Math.sqrt(rate / base.fireRate));
    else if (p.gunCharge > 0) {
      const k = p.gunCharge / base.charge.time;
      p.fireCd = 1 / rate;
      fireGun(w, p, st, base.charge.minMult + (1 - base.charge.minMult) * k, k >= 1);
      p.gunCharge = 0;
    }
  } else if (cmd.fire && p.fireCd <= 0 && ready && p.mag > 0) {
    p.fireCd = 1 / rate;
    fireGun(w, p, st, 1);
    if (base.burst) { p.burstLeft = base.burst.count - 1; p.burstT = base.burst.gap; }
  }
  p.weapon.mag = p.mag; p.weapon.reserve = p.reserve;
}

function reloaded(w: World, p: Player, st: EffectiveStats): void {
  const empty = p.mag === 0;
  if (p.scrounging) p.mag = st.magSize; // out of spare ammo: a slow, free magazine of loose rounds
  else { const take = Math.min(st.magSize - p.mag, p.reserve); p.mag += take; p.reserve -= take; }
  p.scrounging = false; p.fresh = true;
  if (!empty) return;
  if (st.reloadHeal > 0) healPlayer(p, st.reloadHeal);
  if (st.reloadBlast > 0) explodeAt(w, p.x, p.y, 130, st.damage * st.pellets * st.reloadBlast * 2, p);
}

function fireGun(w: World, p: Player, st: EffectiveStats, mult: number, full = false): void {
  const rng = rngOf(w);
  const base = WEAPON_BASES[p.weapon.baseId], ride = !!w.floor.coaster;
  if (!ride) p.mag--;
  p.shots++; p.shotN++;
  if (ride) w.floor.coaster!.shots++;
  // what the parts do to this one shot
  let big = 1;
  if (st.every7 > 0 && p.shotN >= 7) { p.shotN = 0; big *= st.every7; }
  if (st.lastShot > 0 && p.mag === 0) big *= st.lastShot;
  if (p.fresh) { if (st.firstShot > 0) big *= st.firstShot; big *= 1 + 1.2 * has(p, 'ace'); }
  p.fresh = false;
  mult *= big;
  const coin = Math.max(1, Math.round(econ(w.floorIndex)));
  if (st.coinOp > 0 && p.chips >= coin) { p.chips -= coin; mult *= 1 + st.coinOp; }
  if (st.gamble > 0) mult *= rng.range(0.6, st.gamble);
  if (!st.broken && !ride) {
    // scaled by magazine size so every kind of gun lasts about the same number of magazines
    p.weapon.durability = Math.max(0, p.weapon.durability - GEAR_TUNING.wearPerShot * st.wearMult * (12 / base.magSize));
    if (p.weapon.durability <= 0) w.events.push({ type: 'text', x: p.x, y: p.y - 50, text: 'GUN BROKEN! (Gunsmith, 7s or the cashier fix it)', color: 0xff5a5a });
  }
  const mx = p.x + Math.cos(p.aim) * 18, my = p.y + Math.sin(p.aim) * 18;
  const spread = st.spread + p.bloom;
  if (base.bloom) p.bloom = Math.min(base.bloom.max, p.bloom + base.bloom.perShot);
  const kind: Projectile['kind'] = base.id === 'saw' ? 'saw' : base.id === 'bubbly' ? 'spray' : base.id === 'mic' ? 'sound' : base.explode ? 'shell' : base.charge ? 'rail' : base.id === 'cards' ? 'pcard' : 'bullet';
  const volleys = 1 + (rng.chance(st.double) ? 1 : 0);
  for (let v = 0; v < volleys; v++) for (let i = 0; i < st.pellets; i++) {
    const a = p.aim + rng.range(-spread, spread) + (v ? 0.09 * (rng.chance(0.5) ? 1 : -1) : 0);
    const speed = st.bulletSpeed * (st.pellets > 1 ? rng.range(0.85, 1.1) : 1);
    spawnProjectile(w, {
      kind, look: base.id, fromPlayer: true, ownerId: p.id, x: mx, y: my,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      damage: st.damage * mult, radius: st.bulletRadius * (big > 1.5 ? 1.6 : 1), life: st.range * (st.boomerang ? 1.2 : 1), pierce: st.pierce, bounces: st.bounces,
      knockback: st.knockback, explode: st.explodeRadius, charged: full, fx: st, homing: st.homing, boomerang: st.boomerang, rehit: base.rehit ?? 0, rehitT: base.rehit ?? 0, grow: base.grow ?? 0,
    });
  }
  w.events.push({ type: 'shot', x: mx, y: my, weapon: p.weapon.baseId });
  if (big > 1.5) w.events.push({ type: 'sound', name: 'bigShot' });
}

function throwChip(w: World, p: Player): void {
  // use the selected chip, or the biggest one you can afford below it
  let idx = p.chipIdx;
  while (idx > 0 && CHIP_DENOMS[idx].value > p.chips) idx--;
  const d = CHIP_DENOMS[idx];
  if (d.value > p.chips) return;
  const charged = p.chargeT >= CHIP_THROW.chargeTime, nod = has(p, 'bobble');
  p.chips -= d.value;
  p.throwCd = CHIP_THROW.cooldown;
  const speed = CHIP_THROW.speed * (charged ? CHIP_THROW.chargedSpeedMult : 1);
  spawnProjectile(w, {
    kind: 'chip', fromPlayer: true, ownerId: p.id, x: p.x + Math.cos(p.aim) * 16, y: p.y + Math.sin(p.aim) * 16,
    vx: Math.cos(p.aim) * speed, vy: Math.sin(p.aim) * speed,
    damage: d.damage * (1 + CHIP_THROW.perFloor * w.floorIndex) * (charged ? CHIP_THROW.chargedDamageMult : 1) * (1 + nod), radius: 6, life: CHIP_THROW.range,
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
  p.mag = Math.min(g.mag, gunStats(p).magSize); p.reserve = g.reserve;
  p.reloadT = 0; p.scrounging = false; p.gunCharge = 0; p.bloom = 0; p.burstLeft = 0; p.streak = 0; p.fresh = false;
  p.switchT = WEAPON_SLOTS.switchTime;
}

export interface Target { prop?: Prop; pickupId?: number; label: string }
/** What is the player standing next to that E would use? Also used by the screen to show the prompt. */
export function interactTarget(w: World, p: Player): Target | null {
  let best: Target | null = null, bd = Infinity;
  if (w.floor.coaster) return null;
  for (const q of w.pickups) {
    if ((q.kind !== 'gear' && q.kind !== 'prize') || q.dead) continue;
    const d = dist(p.x, p.y, q.x, q.y) - 60; // loot at your feet always wins over a machine beside you
    if (d >= -12 || d >= bd) continue;
    bd = d;
    best = q.kind === 'prize' ? { pickupId: q.id, label: `open the ${q.pick!.title}` } : { pickupId: q.id, label: p.stash ? `swap your ${gearName(p.weapon)} for the ${gearName(q.gear!)}` : `pick up the ${gearName(q.gear!)} (second slot)` };
  }
  for (const q of w.floor.props) {
    const d = dist(p.x, p.y, q.x, q.y) - 20;
    if (d > PLAYER.interactRadius || d >= bd) continue;
    let label = '';
    if (q.machine) label = `play ${MACHINES[q.machine.kind].name}`;
    else if (q.kind === 'cashier') label = 'talk to the CASHIER';
    else if (q.kind === 'blackjack') label = 'play BLACKJACK';
    else if (q.kind === 'buffetTable' && !q.used) label = 'EAT until it stops being fun (full heal)';
    else if (q.kind === 'samples' && !q.used) label = 'take a FREE SAMPLE. It is probably fine';
    else if (q.kind === 'coaster' && !q.used) label = 'RIDE the High Roller Coaster (one ride)';
    else if (q.kind === 'elevator' && q.open) label = w.floor.def.kind === 'club' ? 'use the ELEVATOR: cash out, or keep climbing' : w.floor.next.length > 1 ? 'choose the NEXT FLOOR' : 'ride the elevator UP';
    if (label) { bd = d; best = { prop: q, label }; }
  }
  return best;
}

function interact(w: World, p: Player): void {
  if (p.menu) { if (!spinning(w, p)) closeMenu(w, p); return; }
  const t = interactTarget(w, p);
  if (!t) return;
  if (t.pickupId !== undefined) {
    const pk = w.pickups.find((q) => q.id === t.pickupId)!;
    if (pk.kind === 'prize') { p.picks.push(pk.pick!); w.events.push({ type: 'sound', name: 'prize' }); } else takeGun(w, p, pk.gear!);
    pk.dead = true;
    return;
  }
  const prop = t.prop!;
  if (prop.kind === 'machine' || prop.kind === 'cashier' || prop.kind === 'blackjack') {
    p.menu = { kind: prop.kind, propId: prop.id };
    w.events.push({ type: 'sound', name: 'menu' });
  } else if (prop.kind === 'buffetTable') {
    prop.used = true;
    healPlayer(p, 9999);
    w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: 'WORTH IT', color: 0x9aff6a }); w.events.push({ type: 'sound', name: 'eat' });
  } else if (prop.kind === 'samples') {
    prop.used = true;
    const s = rngOf(w).weighted(SAMPLES, (q) => q.w);
    p.sample = s.id; p.sampleT = s.time;
    if (s.id === 'heal') healPlayer(p, p.maxHp * 0.4);
    w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: sampleById(s.id)!.label, color: s.good ? 0x9aff6a : 0xff8a8a }); w.events.push({ type: 'sound', name: s.good ? 'pickup' : 'deny' });
  } else if (prop.kind === 'coaster') { prop.used = true; boardCoaster(w, p); }
  else if (prop.kind === 'elevator') {
    // from the Ballers Club you choose: cash out and end the run, or keep climbing (endless mode)
    if (w.floor.def.kind === 'club' || w.floor.next.length > 1) { p.menu = { kind: 'elevator', propId: prop.id }; w.events.push({ type: 'sound', name: 'menu' }); }
    else enterFloor(w, w.floorIndex + 1);
  }
}

function closeMenu(w: World, p: Player): void {
  if (p.menu?.kind === 'blackjack') leaveTable(w, p);
  p.menu = null;
}

/** Take a gun. With a free slot you keep both; otherwise the gun in your hands is dropped. */
export function takeGun(w: World, p: Player, g: Gear): void {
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

function takePick(w: World, p: Player, index: number): void {
  const pick = p.picks[0];
  if (!pick || index > 3 || index < 0) return;
  const o = index === 3 ? null : pick.options[index];
  if (index < 3 && !o) return;
  p.picks.shift();
  if (!o) p.chips += pick.chips;
  else if (o.kind === 'charm') giveCharm(p, o.id);
  else if (o.kind === 'gun') takeGun(w, p, o.gear);
  else if (o.kind === 'chips') p.chips += o.n;
  else {
    p.weapon.parts[o.slot] = o.part; refreshGear(p.weapon);
    p.mag = Math.min(p.mag, gunStats(p).magSize);
    w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: `${SLOT_NAMES[o.slot]}: ${PARTS[o.part.id].name}`, color: PARTS[o.part.id].color });
  }
  w.events.push({ type: 'prizeTaken', option: o });
}

export const cashierPrice = (w: World, p: Player, item: 'health' | 'ammo' | 'repair' | 'swap'): number =>
  price((item === 'health' ? CASHIER.healthPrice : item === 'ammo' ? CASHIER.ammoPrice : item === 'repair' ? CASHIER.repairPrice : CASHIER.swapPrice) * charmStats(p).price, w.floorIndex);

function doAction(w: World, p: Player, a: Action): void {
  if (a.type === 'pick') { takePick(w, p, a.index); return; }
  if (p.picks.length) return; // choose first
  if (a.type === 'closeMenu') { if (!spinning(w, p)) closeMenu(w, p); return; }
  if (!p.menu) return;
  const prop = w.floor.props.find((q) => q.id === p.menu!.propId);
  if (!prop) return;
  const deny = () => w.events.push({ type: 'sound', name: 'deny' });
  if (a.type === 'elevator') {
    if (p.menu.kind !== 'elevator') return;
    p.menu = null;
    if (a.choice === 'cashOut') { if (w.floor.def.kind === 'club') { w.status = 'won'; w.endT = 0.8; } }
    else enterFloor(w, w.floorIndex + 1, a.theme && w.floor.next.includes(a.theme) ? a.theme : w.floor.next[0]);
  } else if (a.type === 'm' && prop.machine) machineAction(w, p, prop, a.op, a.n ?? 0);
  else if (a.type === 'blackjack' && p.menu.kind === 'blackjack') blackjackMove(w, p, a.move);
  else if (a.type === 'swapPart' && p.menu.kind === 'cashier') {
    // trade one part between your two guns
    const g = p.weapon, o = p.stash, cost = cashierPrice(w, p, 'swap');
    if (!o || !g.parts[a.slot] || !o.parts[a.slot] || p.chips < cost) return void deny();
    p.chips -= cost;
    [g.parts[a.slot], o.parts[a.slot]] = [o.parts[a.slot], g.parts[a.slot]];
    refreshGear(g); refreshGear(o);
    p.mag = Math.min(p.mag, gunStats(p).magSize);
    w.events.push({ type: 'sound', name: 'buy' });
  } else if (a.type === 'buy' && p.menu.kind === 'cashier') {
    // D20 — chips for health, ammo and durability repairs
    const cost = cashierPrice(w, p, a.item);
    if (p.chips < cost || (a.item === 'health' && p.hp >= p.maxHp) || (a.item === 'repair' && p.weapon.durability >= GEAR_TUNING.maxDurability)) return void deny();
    p.chips -= cost;
    if (a.item === 'health') healPlayer(p, CASHIER.healthAmount);
    else if (a.item === 'ammo') {
      p.reserve += gunStats(p).magSize * CASHIER.ammoMags;
      if (p.stash) p.stash.reserve += effectiveStats(p.stash).magSize * CASHIER.ammoMags; // both guns are topped up
    } else p.weapon.durability = GEAR_TUNING.maxDurability;
    w.events.push({ type: 'sound', name: 'buy' });
  }
}

export { chipIdxForValue, elevatorOf };
