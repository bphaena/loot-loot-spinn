// Automated checks of the game rules for Milestone 1. Run with: npm test
import { describe, expect, it } from 'vitest';
import { BLACKJACK, CASHIER, CHIP_DENOMS, DASH, ENDLESS, JIMMY, KENNY, PARRY, PLAYER, POPULATION, SLICK, TILE } from '../src/data/balance';
import { ENEMIES } from '../src/data/enemies';
import { RUN_FLOORS } from '../src/data/floors';
import { RARITIES } from '../src/data/rarities';
import { GEAR_TUNING, WEAPON_BASES } from '../src/data/weapons';
import { damagePlayer, hurtEnemy, killEnemy, rngOf, spawnProjectile } from '../src/sim/core';
import { spawnEnemy } from '../src/sim/enemies';
import { applySpin, effectiveStats, makeGear, rollGear, rollSpin, spinCost, toggleLock } from '../src/sim/gear';
import { blackjackMove, handValue } from '../src/sim/blackjack';
import { center, inBossRoom, tileAt, tileHeight } from '../src/sim/map';
import { createWorld, enterFloor, step, STEP } from '../src/sim/sim';
import { emptyInput, T_SOLID, T_TABLE, type InputCmd, type Player, type World } from '../src/sim/types';

function run(w: World, seconds: number, input: (t: number) => Partial<InputCmd> = () => ({})) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) step(w, { 0: { ...emptyInput(), aimX: w.players[0].x + 100, aimY: w.players[0].y, ...input(i * STEP) } });
}
/** A quiet world: no enemies, so a test can set up exactly what it needs. */
function quiet(seed = 7, floor = 0): World {
  const w = createWorld(seed);
  if (floor) enterFloor(w, floor);
  w.enemies = [];
  w.pickups = []; // the loot in the dead ends
  w.floor.spawnT = 1e9;
  return w;
}

describe('starting kit (D23, D24)', () => {
  it('starts as Kenny with 500 chips and a grey pistol', () => {
    const p = createWorld(1).players[0];
    expect(p.classId).toBe('kenny');
    expect(p.chips).toBe(500);
    expect(p.weapon.baseId).toBe('pistol');
    expect(RARITIES[p.weapon.rarity].name).toBe('Grey');
  });
  it('has all nine rarity tiers in order', () => {
    expect(RARITIES.map((r) => r.name)).toEqual(['Grey', 'Blue', 'Orange', 'Red', 'Gold', 'Heavenly', 'Prismatic', 'Dark Matter', 'Chippy']);
    expect(RARITIES[8].statMult).toBe(RARITIES[7].statMult);
    expect(RARITIES[8].chipValue).toBe(RARITIES[7].chipValue * 10);
    expect(RARITIES.slice(5).every((r) => r.glow)).toBe(true);
    expect(RARITIES.slice(0, 5).some((r) => r.glow)).toBe(false);
  });
});

describe('moving, shooting, reloading', () => {
  it('moves, and walls stop it', () => {
    const w = quiet();
    const x0 = w.players[0].x;
    run(w, 0.5, () => ({ moveX: 1 }));
    expect(w.players[0].x).toBeGreaterThan(x0 + 50);
    run(w, 30, () => ({ moveY: 1 }));
    expect(w.players[0].y).toBeLessThan(w.floor.h * TILE - TILE);
  });
  it('shoots, runs dry, reloads', () => {
    const w = quiet();
    const p = w.players[0];
    const mag = p.mag;
    run(w, 0.05, () => ({ fire: true }));
    expect(p.mag).toBe(mag - 1);
    expect(w.projectiles.length).toBe(1);
    run(w, 5, () => ({ fire: true }));
    expect(p.reserve).toBeLessThan(WEAPON_BASES.pistol.startReserve);
    run(w, 0.02, () => ({ reload: true }));
    run(w, 2);
    expect(p.mag).toBe(effectiveStats(p.weapon).magSize);
    expect(p.weapon.durability).toBeLessThan(GEAR_TUNING.maxDurability);
  });
  it('a table blocks walking, but shots fly over it', () => {
    const w = quiet();
    const p = w.players[0];
    const tx = Math.floor(p.x / TILE) + 2, ty = Math.floor(p.y / TILE);
    w.floor.tiles[ty * w.floor.w + tx] = T_TABLE;
    run(w, 1, () => ({ moveX: 1 }));
    expect(p.x).toBeLessThan(tx * TILE);
    const e = spawnEnemy(w, 'old', (tx + 2) * TILE, p.y, 1);
    e.state = 'dazed'; e.stateT = -99;
    run(w, 0.5, () => ({ fire: true, aimX: e.x, aimY: e.y }));
    expect(e.hp).toBeLessThan(e.maxHp);
  });
  it('overlapping furniture never leaves you stuck', () => {
    const w = quiet();
    const p = w.players[0];
    const tx = Math.floor(p.x / TILE) + 2, ty = Math.floor(p.y / TILE);
    w.floor.tiles[ty * w.floor.w + tx] = T_TABLE;
    p.x = tx * TILE + 6; p.y = ty * TILE - 8;
    const x0 = p.x, y0 = p.y;
    run(w, 0.5, () => ({ moveX: -1, moveY: -0.4 }));
    expect(Math.hypot(p.x - x0, p.y - y0)).toBeGreaterThan(40);
  });
});

describe('dash (Shift)', () => {
  it('is a quick burst of movement on a short cooldown', () => {
    const w = quiet();
    const p = w.players[0];
    const x0 = p.x;
    run(w, 0.02, () => ({ dash: true, moveX: 1 }));
    run(w, DASH.time, () => ({ moveX: 1 }));
    const moved = p.x - x0;
    expect(moved).toBeGreaterThan(DASH.speed * DASH.time * 0.8);
    // still cooling down: a second press does nothing special
    const x1 = p.x;
    run(w, 0.1, () => ({ dash: true, moveX: 1 }));
    expect(p.x - x1).toBeLessThan(PLAYER.speed * 0.1 + 8);
    run(w, DASH.cooldown);
    const x2 = p.x;
    run(w, 0.02, () => ({ dash: true, moveX: 1 }));
    run(w, DASH.time, () => ({ moveX: 1 }));
    expect(p.x - x2).toBeGreaterThan(DASH.speed * DASH.time * 0.8);
  });
  it('dashes the way you aim when standing still, and you cannot be hurt mid-dash', () => {
    const w = quiet();
    const p = w.players[0];
    const y0 = p.y;
    run(w, 0.02, () => ({ dash: true, aimX: p.x, aimY: p.y - 100 }));
    expect(p.invuln).toBeGreaterThan(0);
    const e = spawnEnemy(w, 'old', p.x, p.y - 200, 1);
    w.projectiles.push({ ...w.projectiles[0] }); w.projectiles.length = 0;
    run(w, 0.1, () => ({ aimX: p.x, aimY: p.y - 100 }));
    expect(p.y).toBeLessThan(y0 - 40);
    void e;
  });
});

describe('parry (Space)', () => {
  const shotAt = (w: World, damage = 10) => {
    const p = w.players[0];
    w.projectiles.push({
      id: 9001, kind: 'coin', look: 'coin', fromPlayer: false, ownerId: -1, x: p.x + 120, y: p.y, z: 12, vx: -300, vy: 0, damage, radius: 6, life: 3,
      pierce: 0, bounces: 0, chipValue: 0, chipIdx: 0, charged: false, homing: 0, explode: 0, knockback: 0, effect: '', unblockable: false, parried: false, hit: [], dead: false,
    });
  };
  it('a well-timed parry sends a shot back, harder, and costs no health', () => {
    const w = quiet();
    const p = w.players[0];
    const e = spawnEnemy(w, 'old', p.x + 260, p.y, 1);
    e.state = 'dazed'; e.stateT = -99;
    shotAt(w);
    run(w, 0.2, () => ({ aimX: e.x, aimY: e.y }));
    run(w, 0.02, () => ({ parry: true, aimX: e.x, aimY: e.y }));
    run(w, 0.6, () => ({ aimX: e.x, aimY: e.y }));
    expect(p.hp).toBe(p.maxHp);
    expect(w.stats.parries).toBe(1);
    expect(e.dead || e.hp <= e.maxHp - 10 * PARRY.reflectDamageMult + 1).toBe(true);
  });
  it('a parry pressed at the wrong time does not help, and has a cooldown', () => {
    const w = quiet();
    const p = w.players[0];
    shotAt(w);
    run(w, 0.02, () => ({ parry: true }));
    run(w, 0.02 + PARRY.window);
    expect(p.parryCd).toBeGreaterThan(0);
    run(w, 0.4, () => ({ parry: true }));
    expect(p.hp).toBe(p.maxHp - 10);
  });
  it('parrying a melee hit stuns the attacker and hurts them', () => {
    const w = quiet();
    const p = w.players[0];
    const e = spawnEnemy(w, 'bachelor', p.x + 30, p.y, 1);
    e.state = 'windup'; e.stateT = ENEMIES.bachelor.ai.windup - 0.05; e.dirX = -1; e.dirY = 0;
    run(w, 0.02, () => ({ parry: true }));
    run(w, 0.1);
    expect(p.hp).toBe(p.maxHp);
    expect(e.dead || e.stunT > 0).toBe(true);
    expect(e.hp).toBeLessThan(e.maxHp);
  });
  it('some attacks cannot be parried', () => {
    const w = quiet();
    const p = w.players[0];
    shotAt(w);
    w.projectiles[0].unblockable = true;
    run(w, 0.3);
    run(w, 0.02, () => ({ parry: true }));
    run(w, 0.3);
    expect(p.hp).toBeLessThan(p.maxHp);
  });
});

describe('two weapon slots', () => {
  const gunOnFloor = (w: World, baseId: string) => {
    const p = w.players[0];
    const g = makeGear(5000 + w.pickups.length, baseId, 1);
    w.pickups.push({ id: 7000 + w.pickups.length, kind: 'gear', x: p.x, y: p.y, vx: 0, vy: 0, value: 0, gear: g, age: 1, dead: false });
    return g;
  };
  it('a second gun goes in the free slot; Q switches; each gun keeps its own ammo', () => {
    const w = quiet();
    const p = w.players[0];
    const pistol = p.weapon;
    const revolver = gunOnFloor(w, 'revolver');
    run(w, 0.02, () => ({ interact: true }));
    expect(p.weapon).toBe(revolver);
    expect(p.stash).toBe(pistol);
    expect(w.pickups.filter((k) => k.kind === 'gear').length).toBe(0);
    expect(p.mag).toBe(6);
    run(w, 0.5);
    run(w, 0.05, () => ({ fire: true }));
    expect(p.mag).toBe(5);
    run(w, 0.02, () => ({ switchWeapon: true }));
    expect(p.weapon).toBe(pistol);
    expect(p.mag).toBe(12);
    run(w, 0.5);
    run(w, 0.02, () => ({ switchWeapon: true }));
    expect(p.weapon).toBe(revolver);
    expect(p.mag).toBe(5);
  });
  it('with both slots full, picking up a gun drops the one in your hands', () => {
    const w = quiet();
    const p = w.players[0];
    gunOnFloor(w, 'revolver');
    run(w, 0.02, () => ({ interact: true }));
    const smg = gunOnFloor(w, 'smg');
    run(w, 0.02, () => ({ interact: true }));
    expect(p.weapon).toBe(smg);
    expect(p.stash!.baseId).toBe('pistol');
    const dropped = w.pickups.filter((k) => k.kind === 'gear');
    expect(dropped.length).toBe(1);
    expect(dropped[0].gear!.baseId).toBe('revolver');
  });
});

describe('guns play differently', () => {
  const armed = (baseId: string) => {
    const w = quiet();
    const p = w.players[0];
    p.weapon = makeGear(900, baseId, 0); p.mag = p.weapon.mag; p.reserve = p.weapon.reserve;
    return { w, p };
  };
  it('there are eight kinds, each with a line saying how it plays', () => {
    expect(Object.keys(WEAPON_BASES).length).toBe(8);
    for (const b of Object.values(WEAPON_BASES)) expect(b.blurb.length).toBeGreaterThan(10);
  });
  it('the shotgun fires a spread of short-range pellets', () => {
    const { w } = armed('shotgun');
    run(w, 0.03, () => ({ fire: true }));
    expect(w.projectiles.length).toBe(WEAPON_BASES.shotgun.pellets);
    run(w, WEAPON_BASES.shotgun.range + 0.1);
    expect(w.projectiles.length).toBe(0);
  });
  it('the burst rifle fires three rounds from one pull', () => {
    const { w, p } = armed('rifle');
    run(w, 0.03, () => ({ fire: true }));
    run(w, 0.3);
    expect(p.mag).toBe(WEAPON_BASES.rifle.magSize - 3);
  });
  it('the Neon Rail charges while held, fires on release and goes through enemies', () => {
    const { w, p } = armed('rail');
    const a = spawnEnemy(w, 'old', p.x + 120, p.y, 1), b = spawnEnemy(w, 'old', p.x + 200, p.y, 1);
    a.state = b.state = 'dazed'; a.stateT = b.stateT = -99;
    run(w, 1, () => ({ fire: true }));
    expect(p.mag).toBe(WEAPON_BASES.rail.magSize);
    expect(w.projectiles.length).toBe(0);
    run(w, 0.4);
    expect(p.mag).toBe(WEAPON_BASES.rail.magSize - 1);
    expect(a.dead || a.hp < a.maxHp).toBe(true);
    expect(b.dead || b.hp < b.maxHp).toBe(true);
  });
  it('the Chip Cannon round explodes and hurts everything nearby', () => {
    const { w, p } = armed('launcher');
    const a = spawnEnemy(w, 'old', p.x + 150, p.y, 1), b = spawnEnemy(w, 'old', p.x + 190, p.y + 40, 1);
    a.state = b.state = 'dazed'; a.stateT = b.stateT = -99;
    run(w, 0.03, () => ({ fire: true, aimX: a.x, aimY: a.y }));
    run(w, 0.8);
    expect(a.dead || a.hp < a.maxHp).toBe(true);
    expect(b.dead || b.hp < b.maxHp).toBe(true);
  });
  it('the SMG gets less accurate the longer the trigger is held', () => {
    const { w, p } = armed('smg');
    run(w, 1, () => ({ fire: true }));
    expect(p.bloom).toBeGreaterThan(0.1);
    run(w, 1.5);
    expect(p.bloom).toBe(0);
  });
  it('the revolver shoves enemies back', () => {
    const { w, p } = armed('revolver');
    const a = spawnEnemy(w, 'highroller', p.x + 120, p.y, 1);
    a.state = 'dazed'; a.stateT = -99;
    const x0 = a.x;
    run(w, 0.03, () => ({ fire: true }));
    run(w, 0.5);
    expect(a.x).toBeGreaterThan(x0 + 5);
  });
});

describe('kills (D8, D14, D17)', () => {
  it('a kill heals a little, boosts speed/fire rate, drops chips and fills the jackpot meter', () => {
    const w = quiet();
    const p = w.players[0];
    p.hp = 50;
    const e = spawnEnemy(w, 'drunk', p.x + 300, p.y, 1);
    hurtEnemy(w, e, 9999, p);
    expect(p.hp).toBeGreaterThan(50);
    expect(p.boostStacks).toBe(1);
    expect(p.boostT).toBeGreaterThan(0);
    expect(w.pickups.some((k) => k.kind === 'chips')).toBe(true);
    expect(w.jackpot.value).toBeGreaterThan(0);
  });
  it('Kenny: every hit is a jackpot hit for 3 seconds after a kill', () => {
    const w = quiet();
    const p = w.players[0];
    hurtEnemy(w, spawnEnemy(w, 'old', p.x + 300, p.y, 1), 9999, p);
    expect(p.jackpotT).toBe(KENNY.jackpotWindow);
    const tank = spawnEnemy(w, 'security', p.x + 300, p.y, 1);
    tank.maxHp = tank.hp = 1e6;
    w.events.length = 0;
    for (let i = 0; i < 20; i++) expect(hurtEnemy(w, tank, 10, p)).toBe(10 * PLAYER.critMult);
    expect(w.events.every((ev) => ev.type !== 'damage' || ev.jackpot)).toBe(true);
    p.jackpotT = 0;
    let crits = 0;
    for (let i = 0; i < 200; i++) if (hurtEnemy(w, tank, 10, p) > 10) crits++;
    expect(crits).toBeLessThan(40);
  });
  it('the jackpot meter pays out chips and loot when full', () => {
    const w = quiet();
    const p = w.players[0];
    w.jackpot.value = w.jackpot.target - 1;
    hurtEnemy(w, spawnEnemy(w, 'old', p.x + 300, p.y, 1), 9999, p);
    expect(w.jackpot.count).toBe(1);
    expect(w.events.some((e) => e.type === 'jackpot')).toBe(true);
    expect(w.pickups.some((k) => k.kind === 'gear')).toBe(true);
    const chips = p.chips;
    run(w, 3);
    expect(p.chips).toBeGreaterThan(chips + 100);
  });
});

describe('chips as a weapon (D21)', () => {
  it('higher value chips do more damage and each has its own colour', () => {
    for (let i = 1; i < CHIP_DENOMS.length; i++) expect(CHIP_DENOMS[i].damage).toBeGreaterThan(CHIP_DENOMS[i - 1].damage);
    expect(new Set(CHIP_DENOMS.map((c) => c.color)).size).toBe(CHIP_DENOMS.length);
  });
  it('throwing costs the chip; a miss can be picked back up; a hit hurts', () => {
    const w = quiet();
    const p = w.players[0];
    p.chipIdx = 2; // 25
    run(w, 0.05, () => ({ throwHeld: true, aimX: p.x, aimY: p.y - 100 }));
    run(w, 0.05, () => ({ aimX: p.x, aimY: p.y - 100 }));
    expect(p.chips).toBe(475);
    expect(w.projectiles[0].kind).toBe('chip');
    run(w, 1.5);
    expect(w.pickups.some((k) => k.kind === 'chips' && k.value === 25)).toBe(true);
    const e = spawnEnemy(w, 'security', p.x + 80, p.y, 1);
    e.state = 'dazed';
    run(w, 0.05, () => ({ throwHeld: true }));
    run(w, 0.5);
    expect(e.hp).toBeLessThan(e.maxHp);
  });
});

describe('bathrooms and security (D3, D4)', () => {
  it('has 1-2 bathrooms, each with security posted outside', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const w = createWorld(seed);
      const n = w.floor.bathrooms.length;
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(2);
      const guards = w.enemies.filter((e) => e.type === 'security');
      expect(guards.length).toBe(n);
      for (const b of w.floor.bathrooms) {
        const door = { x: center(b.side === 'west' ? b.tx + b.tw : b.tx - 1), y: center(b.ty + 2) };
        expect(guards.some((g) => Math.hypot(g.x - door.x, g.y - door.y) < TILE * 3)).toBe(true);
      }
    }
  });
  it('walking out the far side of a bathroom puts you on the other side of the map', () => {
    const w = quiet();
    const p = w.players[0];
    const west = w.floor.wraps.find((x) => x.side === 'west')!;
    p.x = center(1); p.y = center(west.ty);
    run(w, 0.5, () => ({ moveX: -1 }));
    expect(p.x).toBeGreaterThan((w.floor.w - 3) * TILE);
    run(w, 0.5, () => ({ moveX: 1 }));
    expect(p.x).toBeLessThan(3 * TILE);
  });
  it('bathrooms are safe: enemies cannot come in or hurt you there', () => {
    const w = quiet();
    const p = w.players[0];
    const b = w.floor.bathrooms[0];
    p.x = center(b.tx + 1); p.y = center(b.ty + 2);
    const doorX = b.side === 'west' ? b.tx + b.tw + 1 : b.tx - 2;
    for (const t of ['drunk', 'old', 'bachelor', 'security']) spawnEnemy(w, t, center(doorX), center(b.ty + 2), 3).angry = true;
    run(w, 12);
    expect(p.inSafeRoom).toBe(true);
    expect(p.hp).toBe(p.maxHp);
  });
});

describe('gear slot machine (D25, D26)', () => {
  it('costs chips, spins, then changes the weapon', () => {
    const w = quiet();
    const p = w.players[0];
    const slot = w.floor.props.find((q) => q.kind === 'slot')!;
    p.x = slot.x; p.y = slot.y + TILE;
    run(w, 0.02, () => ({ interact: true }));
    expect(p.menu?.kind).toBe('slot');
    const before = JSON.stringify(p.weapon);
    run(w, 0.02, () => ({ actions: [{ type: 'spin' }] }));
    expect(p.chips).toBe(500 - spinCost(p.weapon));
    expect(slot.spinT).toBeGreaterThan(0);
    run(w, GEAR_TUNING.spinTime + 0.1);
    expect(JSON.stringify(p.weapon)).not.toBe(before);
    expect(w.stats.spins).toBe(1);
  });
  it('a feature adds a trait slot, raises stats and bumps the rarity', () => {
    const w = quiet();
    const g = w.players[0].weapon;
    const dmg = effectiveStats(g).damage;
    applySpin(g, rollSpin(g, rngOf(w), true));
    expect(g.slots.length).toBe(2);
    expect(g.rarity).toBe(1);
    expect(effectiveStats(g).damage).toBeGreaterThan(dmg);
    for (let i = 0; i < 40; i++) applySpin(g, rollSpin(g, rngOf(w), true));
    expect(g.rarity).toBeGreaterThanOrEqual(7);
    expect(g.slots.length).toBe(GEAR_TUNING.maxSlots);
  });
  it('locked reels and lines are kept, and each lock makes the spin cost 1.5x', () => {
    const w = quiet();
    const g = makeGear(77, 'pistol', 4, rngOf(w));
    g.slots = ['vampire', 'lucky', null];
    const base = spinCost(g);
    toggleLock(g, 'slot', 0);
    expect(spinCost(g)).toBe(Math.round(base * 1.5));
    toggleLock(g, 'line', 0);
    expect(spinCost(g)).toBe(Math.round(base * 1.5 * 1.5));
    const dmg = g.rolls.damage;
    let otherChanged = false;
    for (let i = 0; i < 30; i++) {
      applySpin(g, rollSpin(g, rngOf(w)));
      expect(g.slots[0]).toBe('vampire');
      expect(g.rolls.damage).toBe(dmg);
      if (g.slots[1] !== 'lucky') otherChanged = true;
    }
    expect(otherChanged).toBe(true);
    toggleLock(g, 'slot', 0); toggleLock(g, 'line', 0);
    expect(g.lockSlots.some(Boolean) || g.lockLines.length > 0).toBe(false);
  });
  it('locks can be set at the machine', () => {
    const w = quiet();
    const p = w.players[0];
    const slot = w.floor.props.find((q) => q.kind === 'slot')!;
    p.x = slot.x; p.y = slot.y + TILE;
    run(w, 0.02, () => ({ interact: true }));
    const base = spinCost(p.weapon);
    run(w, 0.02, () => ({ actions: [{ type: 'lock', what: 'line', index: 1 }] }));
    expect(p.weapon.lockLines).toEqual(['fireRate']);
    const rate = p.weapon.rolls.fireRate;
    run(w, 0.02, () => ({ actions: [{ type: 'spin' }] }));
    expect(p.chips).toBe(500 - Math.round(base * 1.5));
    run(w, GEAR_TUNING.spinTime + 0.1);
    expect(p.weapon.rolls.fireRate).toBe(rate);
  });
  it('top rarities are possible but extremely rare', () => {
    const rng = rngOf(createWorld(3));
    const counts = new Array(9).fill(0);
    for (let i = 0; i < 20000; i++) counts[rollGear(i, rng).rarity]++;
    expect(counts[0]).toBeGreaterThan(counts[1]);
    expect(counts[6] + counts[7] + counts[8]).toBeLessThan(60);
  });
});

describe('rest floor cashier (D20)', () => {
  it('sells health, ammo and repairs for chips', () => {
    const w = createWorld(5);
    enterFloor(w, REST);
    const p = w.players[0];
    expect(RUN_FLOORS[REST].kind).toBe('rest');
    expect(w.enemies.length).toBe(0);
    const c = w.floor.props.find((q) => q.kind === 'cashier')!;
    p.x = c.x; p.y = c.y + TILE; p.hp = 40; p.weapon.durability = 60;
    const reserve = p.reserve;
    run(w, 0.02, () => ({ interact: true }));
    expect(p.menu?.kind).toBe('cashier');
    run(w, 0.02, () => ({ actions: [{ type: 'buy', item: 'health' }, { type: 'buy', item: 'ammo' }, { type: 'buy', item: 'repair' }] }));
    expect(p.hp).toBe(40 + CASHIER.healthAmount);
    expect(p.reserve).toBeGreaterThan(reserve);
    expect(p.weapon.durability).toBe(100);
    expect(p.chips).toBe(500 - CASHIER.healthPrice - CASHIER.ammoPrice - 40);
  });
  it('the elevator takes you up', () => {
    const w = createWorld(5);
    enterFloor(w, REST);
    const p = w.players[0];
    const el = w.floor.props.find((q) => q.kind === 'elevator')!;
    p.x = el.x; p.y = el.y + TILE;
    run(w, 0.02, () => ({ interact: true }));
    expect(w.floorIndex).toBe(REST + 1);
    expect(w.floor.def.kind).toBe('fight');
  });
});

const REST = RUN_FLOORS.findIndex((f) => f.kind === 'rest');
const PIT = RUN_FLOORS.findIndex((f) => f.boss === 'pitboss');
const CLUB = RUN_FLOORS.length - 1;

describe('run structure', () => {
  it('is 10 floors: fights, a safe floor on 5, and the Ballers Club on top', () => {
    expect(RUN_FLOORS.length).toBe(10);
    expect(REST).toBe(4);
    expect(RUN_FLOORS[CLUB].kind).toBe('club');
    expect(RUN_FLOORS.filter((f) => f.kind === 'fight').length).toBe(8);
    for (const f of RUN_FLOORS.filter((x) => x.kind === 'fight')) { expect(f.width).toBeGreaterThanOrEqual(100); expect(f.boss).toBeTruthy(); }
  });
  it('the Ballers Club has gear slots, blackjack and a cashier; cashing out wins the run', () => {
    const w = createWorld(2);
    enterFloor(w, CLUB);
    const p = w.players[0];
    expect(w.enemies.length).toBe(0);
    for (const k of ['slot', 'blackjack', 'cashier']) expect(w.floor.props.some((q) => q.kind === k)).toBe(true);
    const el = w.floor.props.find((q) => q.kind === 'elevator')!;
    expect(el.open).toBe(true);
    p.x = el.x; p.y = el.y + TILE;
    run(w, 0.02, () => ({ interact: true }));
    // the elevator asks: cash out, or keep climbing
    expect(p.menu?.kind).toBe('elevator');
    expect(w.status).toBe('playing');
    run(w, 0.02, () => ({ actions: [{ type: 'elevator', choice: 'cashOut' }] }));
    expect(w.status).toBe('won');
  });
});

describe('endless mode', () => {
  it('from the Ballers Club you can keep climbing: the ten floors repeat with everything 8 levels higher', () => {
    const w = createWorld(2);
    enterFloor(w, CLUB);
    const p = w.players[0];
    p.chips = 1234;
    const gun = p.weapon;
    const el = w.floor.props.find((q) => q.kind === 'elevator')!;
    p.x = el.x; p.y = el.y + TILE;
    run(w, 0.02, () => ({ interact: true }));
    run(w, 0.02, () => ({ actions: [{ type: 'elevator', choice: 'climb' }] }));
    expect(w.status).toBe('playing');
    expect(w.floorIndex).toBe(10);
    expect(w.floor.def.kind).toBe('fight');
    expect(w.floor.def.boss).toBe('groom');
    expect(w.floor.def.level).toBe(RUN_FLOORS[0].level! + ENDLESS.levelsPerLap);
    expect(w.floor.def.title).toContain('Floor 11');
    expect(p.chips).toBe(1234);
    expect(p.weapon).toBe(gun);
    const boss = w.enemies.find((e) => e.type === 'groom')!;
    expect(boss.level).toBe(1 + ENDLESS.levelsPerLap);
    // and it keeps going: floor 15 is a rest floor, 20 another Ballers Club, 21 another lap up
    enterFloor(w, 14); expect(w.floor.def.kind).toBe('rest');
    enterFloor(w, 19); expect(w.floor.def.kind).toBe('club');
    enterFloor(w, 20); expect(w.floor.def.level).toBe(RUN_FLOORS[0].level! + 2 * ENDLESS.levelsPerLap);
  });
});

describe('Slick (D15) — Focus', () => {
  const slick = () => { const w = createWorld(5, ['slick']); const p = w.players[0]; w.enemies.length = 0; return { w, p }; };
  const shootAt = (w: World, p: Player, n: number) => {
    for (let i = 0; i < n; i++) spawnProjectile(w, { kind: 'coin', x: p.x + 90 + i * 14, y: p.y, vx: -260, vy: 0, damage: 10 });
  };
  it('Space puts up a ring for 4 seconds that soaks shots into his count instead of sending them back', () => {
    const { w, p } = slick();
    run(w, 0.02, () => ({ parry: true }));
    expect(p.parryT).toBeGreaterThan(3.9);
    shootAt(w, p, 5);
    run(w, 1);
    expect(p.count).toBe(5);
    expect(p.hp).toBe(p.maxHp);
    expect(w.projectiles.length).toBe(0); // absorbed, not reflected
    expect(p.parryT).toBeGreaterThan(2.5); // still up
  });
  it('a Focus that catches nothing costs a much longer wait than one that catches something', () => {
    const a = slick();
    run(a.w, 0.02, () => ({ parry: true }));
    run(a.w, SLICK.focusTime + 0.1);
    expect(a.p.parryCd).toBeGreaterThan(SLICK.missCooldown - 0.3);
    const b = slick();
    run(b.w, 0.02, () => ({ parry: true }));
    shootAt(b.w, b.p, 1);
    run(b.w, SLICK.focusTime + 0.1);
    expect(b.p.parryCd).toBeLessThan(SLICK.cooldown);
    expect(SLICK.missCooldown).toBeGreaterThan(PARRY.cooldown * 4);
  });
  it('each use on a floor lasts less, and overusing it brings three guards who never give up', () => {
    const { w, p } = slick();
    p.maxHp = p.hp = 1e6;
    const lasts: number[] = [];
    for (let i = 0; i < SLICK.heatLimit; i++) {
      p.parryCd = 0; p.parryT = 0; p.focusOn = false;
      run(w, 0.02, () => ({ parry: true }));
      lasts.push(p.focusMax);
    }
    expect(lasts[1]).toBeLessThan(lasts[0]);
    expect(lasts[lasts.length - 1]).toBeGreaterThanOrEqual(SLICK.focusMinTime);
    const guards = w.enemies.filter((e) => e.type === 'security' && e.hunt);
    expect(guards.length).toBe(SLICK.guards);
    // lead them far from where they appeared: they keep coming
    const far = Math.hypot(guards[0].x - p.x, guards[0].y - p.y);
    run(w, 3);
    expect(guards.every((g) => g.state !== 'return' && g.state !== 'guard')).toBe(true);
    expect(Math.hypot(guards[0].x - p.x, guards[0].y - p.y)).toBeLessThan(far);
    // a new floor starts fresh
    enterFloor(w, 1);
    expect(p.focusUses).toBe(0);
  });
  it('holding F spends the count on a burst; half a charge spends half for half the damage', () => {
    const { w, p } = slick();
    const dmg = (hold: number) => {
      w.enemies.length = 0; w.events.length = 0;
      const e = spawnEnemy(w, 'security', p.x + 80, p.y, 1);
      e.hp = e.maxHp = 1e6; e.state = 'idle';
      p.count = 20; p.abilityT = 0;
      run(w, hold, () => ({ burstHeld: true }));
      run(w, 0.05);
      const ev = w.events.find((x) => x.type === 'spend') as { amount: number };
      return { hit: e.hp < 1e6, amount: ev.amount, left: p.count };
    };
    const full = dmg(SLICK.chargeTime + 0.1), half = dmg(SLICK.chargeTime / 2);
    expect(full.left).toBe(0);
    expect(half.left).toBe(10);
    expect(full.hit && half.hit).toBe(true); // everything close by is caught in the blast
    expect(half.amount / full.amount).toBeCloseTo(0.5, 1);
  });
  it('holding G spends the count on healing instead', () => {
    const { w, p } = slick();
    p.hp = 20; p.count = 20;
    run(w, SLICK.chargeTime + 0.1, () => ({ healHeld: true }));
    run(w, 0.05);
    expect(p.count).toBe(0);
    expect(p.hp).toBe(20 + 20 * SLICK.healPerCount);
  });
});

describe('Jimmy (D16) — buzz and withdrawal', () => {
  const jimmy = () => { const w = createWorld(6, ['jimmy']); return { w, p: w.players[0] }; };
  const kill = (w: World, p: Player) => { const e = spawnEnemy(w, 'old', p.x + 300, p.y, 1); killEnemy(w, e, p); };
  it('every kill adds buzz, which raises damage, fire rate and speed, capped by the floor', () => {
    const { w, p } = jimmy();
    expect(w.floor.enemyTotal).toBeGreaterThan(20);
    for (let i = 0; i < 10; i++) kill(w, p);
    expect(p.buzz).toBe(10);
    const e = spawnEnemy(w, 'security', p.x + 300, p.y, 1);
    e.hp = e.maxHp = 1e6;
    p.buzz = 0; let base = 0; for (let i = 0; i < 400; i++) base += hurtEnemy(w, e, 100, p);
    p.buzz = 50; let high = 0; for (let i = 0; i < 400; i++) high += hurtEnemy(w, e, 100, p);
    expect(high / base).toBeGreaterThan(1 + 50 * JIMMY.damagePerBuzz - 0.2);
    // the cap: never more buzz than the floor has enemies
    p.buzz = w.floor.enemyTotal;
    kill(w, p);
    expect(p.buzz).toBe(w.floor.enemyTotal);
    p.buzz = 9999;
    enterFloor(w, 1);
    expect(p.buzz).toBe(w.floor.enemyTotal);
  });
  it('every hit he takes knocks some buzz off', () => {
    const { w, p } = jimmy();
    p.buzz = 10;
    damagePlayer(w, p, 5);
    expect(p.buzz).toBe(10 - JIMMY.buzzLostPerHit);
    p.invuln = 0; p.buzz = 1;
    damagePlayer(w, p, 5);
    expect(p.buzz).toBe(0); // never below zero
    const k = createWorld(6);
    damagePlayer(k, k.players[0], 5);
    expect(k.players[0].buzz).toBe(0); // other characters are unaffected
  });
  it('too long without a kill brings withdrawal: half the buzz gone and weak until the next kill', () => {
    const { w, p } = jimmy();
    w.enemies.length = 0;
    p.buzz = 20;
    run(w, JIMMY.cravingTime - 1);
    expect(p.withdrawal).toBe(false);
    run(w, 1.2);
    expect(p.withdrawal).toBe(true);
    expect(p.buzz).toBe(10);
    run(w, 30);
    expect(p.buzz).toBe(10); // it does not keep draining
    kill(w, p);
    expect(p.withdrawal).toBe(false);
    expect(p.cravingT).toBe(JIMMY.cravingTime);
  });
  it('the clock stops in menus, runs slowly in a boss fight and is off on the rest floor', () => {
    const { w, p } = jimmy();
    w.enemies.length = 0;
    const slot = w.floor.props.find((q) => q.kind === 'slot')!;
    p.x = slot.x; p.y = slot.y + 50;
    run(w, 0.02, () => ({ interact: true }));
    expect(p.menu?.kind).toBe('slot');
    const t = p.cravingT;
    run(w, 5);
    expect(p.cravingT).toBe(t);
    const j = createWorld(6, ['jimmy']);
    const jp = j.players[0], br = j.floor.bossRoom!;
    jp.maxHp = jp.hp = 1e6;
    jp.x = br.doorX; jp.y = br.doorY - 150;
    run(j, 0.1);
    expect(j.floor.bossAwake).toBe(true);
    const t2 = jp.cravingT;
    run(j, 2);
    expect(t2 - jp.cravingT).toBeCloseTo(2 * JIMMY.bossFightRate, 1);
    enterFloor(j, REST);
    jp.withdrawal = true; enterFloor(j, REST);
    expect(jp.withdrawal).toBe(false);
    run(j, JIMMY.cravingTime + 5);
    expect(jp.withdrawal).toBe(false);
  });
});

describe('finite enemies and boss rooms', () => {
  it('enemies never respawn and stay put until a player comes near', () => {
    const w = createWorld(4);
    const n = w.enemies.length;
    expect(n).toBeGreaterThan(30);
    run(w, 90);
    expect(w.enemies.length).toBe(n);
    for (const e of w.enemies) {
      if (e.type === 'security') continue;
      expect(e.state).toBe('idle');
      expect(Math.hypot(e.x - e.homeX, e.y - e.homeY)).toBeLessThan(POPULATION.wanderRadius + 60);
    }
    // walking up to a pack wakes it
    const e = w.enemies.find((x) => !x.bossRoom && x.type !== 'security')!;
    w.players[0].x = e.x + 120; w.players[0].y = e.y;
    run(w, 0.2);
    expect(e.state).not.toBe('idle');
    run(w, 60);
    expect(w.enemies.length).toBeLessThanOrEqual(n);
  });
  it('every fight floor has a boss room you can walk to, and so are the elevator and bathrooms', () => {
    for (let fi = 0; fi < RUN_FLOORS.length; fi++) {
      if (RUN_FLOORS[fi].kind !== 'fight') continue;
      for (const seed of [1, 2, 3, 4]) {
        const w = createWorld(seed);
        if (fi) enterFloor(w, fi);
        const f = w.floor;
        // flood fill from where you arrive, walking only (tables count as blocked)
        const seen = new Uint8Array(f.w * f.h);
        const q = [[Math.floor(f.spawn.x / TILE), Math.floor(f.spawn.y / TILE)]];
        seen[q[0][1] * f.w + q[0][0]] = 1;
        while (q.length) {
          const [x, y] = q.pop()!;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (seen[ny * f.w + nx] || tileHeight(tileAt(f, nx, ny)) > 0) continue;
            seen[ny * f.w + nx] = 1; q.push([nx, ny]);
          }
        }
        const reach = (tx: number, ty: number) => seen[ty * f.w + tx] === 1;
        const br = f.bossRoom!;
        expect(reach(br.tx + 1, br.ty + 1)).toBe(true);
        expect(reach(Math.floor(f.w / 2), 1)).toBe(true);
        for (const b of f.bathrooms) expect(reach(b.tx + 1, b.ty + 2)).toBe(true);
        for (const e of w.enemies) expect(reach(Math.floor(e.x / TILE), Math.floor(e.y / TILE))).toBe(true);
        // the boss and only the boss party are in the room
        const inside = w.enemies.filter((e) => inBossRoom(f, e.x, e.y));
        expect(inside.length).toBeGreaterThan(0);
        expect(inside.every((e) => e.bossRoom)).toBe(true);
        expect(inside.some((e) => e.type === f.def.boss)).toBe(true);
        if (f.def.boss === 'groom') expect(inside.length).toBe(1 + f.def.partySize!);
      }
    }
  });
  it('the fight starts when you walk in: the doorway seals, and clearing the room opens everything', () => {
    const w = createWorld(5);
    const p = w.players[0];
    const f = w.floor;
    const el = f.props.find((q) => q.kind === 'elevator')!;
    const br = f.bossRoom!;
    const room = w.enemies.filter((e) => e.bossRoom);
    const groom = room.find((e) => e.type === 'groom')!;
    expect(room.every((e) => e.state === 'idle')).toBe(true);
    // cannot be picked off from outside
    hurtEnemy(w, groom, 50, p);
    expect(groom.hp).toBe(groom.maxHp);
    p.x = br.doorX; p.y = center(br.ty + br.th - 3);
    run(w, 0.2);
    expect(f.bossAwake).toBe(true);
    expect(f.gateClosed).toBe(true);
    expect(f.gate.every((i) => f.tiles[i] === T_SOLID)).toBe(true);
    expect(room.every((e) => e.state !== 'idle')).toBe(true);
    hurtEnemy(w, groom, 99999, p);
    expect(el.open).toBe(false); // the bachelors are still up
    for (const e of room) hurtEnemy(w, e, 99999, p);
    expect(el.open).toBe(true);
    expect(f.gateClosed).toBe(false);
    expect(f.gate.every((i) => f.tiles[i] !== T_SOLID)).toBe(true);
    expect(w.pickups.some((k) => k.kind === 'gear')).toBe(true);
  });
  it('the four bosses are spread across the run', () => {
    expect(RUN_FLOORS.filter((d) => d.kind === 'fight').map((d) => d.boss)).toEqual(['groom', 'speeddealer', 'bigpharma', 'pitboss', 'groom', 'speeddealer', 'bigpharma', 'pitboss']);
  });
});

/** Start the boss fight on a floor with only the boss left, standing a little south of him. */
function bossFight(seed: number, type: string) {
  const w = createWorld(seed);
  enterFloor(w, RUN_FLOORS.findIndex((d) => d.boss === type));
  const boss = w.enemies.find((e) => e.type === type)!;
  w.enemies = [boss];
  w.pickups = [];
  const p = w.players[0];
  p.x = boss.x; p.y = boss.y + 260;
  run(w, 0.05);
  return { w, boss, p };
}

describe('High Roller', () => {
  it('his chip rings do not leave worthless chips lying on the floor', () => {
    const w = createWorld(3);
    const p = w.players[0];
    p.maxHp = p.hp = 1e6;
    w.enemies.length = 0;
    spawnEnemy(w, 'highroller', p.x + 150, p.y, 1);
    run(w, 14);
    expect(w.pickups.filter((k) => k.kind === 'chips' && k.value <= 0).length).toBe(0);
  });
});

describe('Speed Dealer (D28)', () => {
  it('takes your chips faster the longer the fight lasts, and darts around the room', () => {
    const { w, boss, p } = bossFight(3, 'speeddealer');
    expect(w.floor.bossAwake).toBe(true);
    p.chips = 5000; p.maxHp = p.hp = 1e6;
    const x0 = boss.x, y0 = boss.y;
    run(w, 10, () => ({ aimX: boss.x, aimY: boss.y }));
    const first = 5000 - p.chips;
    expect(first).toBeGreaterThan(20);
    const mid = p.chips;
    let far = 0;
    for (let i = 0; i < 10; i++) { run(w, 1); far = Math.max(far, Math.hypot(boss.x - x0, boss.y - y0)); }
    expect(mid - p.chips).toBeGreaterThan(first);
    expect(far).toBeGreaterThan(120);
    expect(boss.pot).toBe(5000 - p.chips);
  });
  it('is the bane of the Gambler: Kenny gets extra loot, and some of the chips back', () => {
    const { w, boss, p } = bossFight(3, 'speeddealer');
    boss.pot = 400;
    hurtEnemy(w, boss, 1e6, p);
    expect(w.pickups.filter((k) => k.kind === 'gear').length).toBe(2);
    expect(w.pickups.filter((k) => k.kind === 'chips').reduce((n, k) => n + k.value, 0)).toBe(200);
    expect(w.floor.objectiveDone).toBe(true);
  });
});

describe('Big Pharma (D27)', () => {
  it('casts debuffs, then becomes a giant that fires laser beams', () => {
    const { w, boss, p } = bossFight(4, 'bigpharma');
    p.maxHp = p.hp = 1e6;
    // take the pillars out so nothing blocks his spells in this check
    const br = w.floor.bossRoom!;
    for (let y = br.ty; y < br.ty + br.th; y++) for (let x = br.tx; x < br.tx + br.tw; x++) w.floor.tiles[y * w.floor.w + x] = 6;
    let slowed = false, weak = false;
    for (let i = 0; i < 40 && !(slowed && weak); i++) { run(w, 0.5); slowed ||= p.slowT > 0; weak ||= p.weakT > 0; }
    expect(slowed).toBe(true);
    expect(weak).toBe(true);
    boss.hp = boss.maxHp * 0.4;
    run(w, 0.1);
    expect(boss.state).toBe('morph');
    const hp = boss.hp;
    hurtEnemy(w, boss, 100, p);
    expect(boss.hp).toBe(hp); // cannot be hurt while changing
    run(w, ENEMIES.bigpharma.ai.morphTime + 0.1);
    expect(boss.phase).toBe(2);
    let beams = 0;
    for (let i = 0; i < 40 && !beams; i++) { run(w, 0.25); beams = w.beams.length; }
    expect(beams).toBeGreaterThan(0);
  });
  it('a laser burns you, but a wall blocks it', () => {
    const { w, boss, p } = bossFight(4, 'bigpharma');
    boss.state = 'lasers'; boss.stateT = -99; boss.cd = 99; boss.buffT = 99;
    const beam = () => w.beams.push({ id: 1, ownerId: boss.id, angle: Math.PI / 2, turn: 0, delay: 0, life: 1, width: 26, length: 1000, reach: 1000, damage: 20, dead: false });
    p.x = boss.x; p.y = boss.y + 200;
    beam();
    run(w, 0.1);
    expect(p.hp).toBeLessThan(p.maxHp);
    p.hp = p.maxHp; p.invuln = 0;
    w.floor.tiles[Math.floor((boss.y + 100) / TILE) * w.floor.w + Math.floor(boss.x / TILE)] = T_SOLID;
    w.beams.length = 0; beam();
    run(w, 0.1);
    expect(p.hp).toBe(p.maxHp);
  });
});

function pitFight(seed: number) {
  const r = bossFight(seed, 'pitboss');
  r.boss.state = 'chase';
  return r;
}

describe('Pit Boss (D29)', () => {
  it('counters a wound-up attack and throws it back', () => {
    const { w, boss, p } = pitFight(9);
    boss.cd = 99; boss.cd2 = 0;
    p.x = boss.x; p.y = boss.y + 250;
    const aim = { aimX: boss.x, aimY: boss.y };
    run(w, 0.7, () => ({ throwHeld: true, ...aim }));
    expect(boss.state).toBe('counter');
    const hp = boss.hp;
    run(w, 0.4, () => aim);
    expect(boss.hp).toBe(hp);
    expect(w.events.some((e) => e.type === 'counter')).toBe(true);
    run(w, 1, () => aim);
    expect(p.hp).toBeLessThan(p.maxHp);
  });
  it('drops no chips; beating him clears the boss room', () => {
    const { w, boss, p } = pitFight(9);
    hurtEnemy(w, boss, 1e6, p);
    expect(w.pickups.filter((k) => k.kind === 'chips').length).toBe(0);
    expect(w.floor.objectiveDone).toBe(true);
    expect(w.status).toBe('playing');
  });
  it('his charge cannot be parried, and crashing into a wall stuns him', () => {
    const { w, boss, p } = pitFight(9);
    boss.cd = 99; boss.cd2 = 99; boss.buffT = 99;
    p.x = boss.x; p.y = boss.y + 120;
    boss.state = 'charge'; boss.stateT = 0; boss.n = 0; boss.dirX = 0; boss.dirY = 1;
    run(w, 0.3, () => ({ parry: true }));
    expect(p.hp).toBeLessThan(p.maxHp);
    boss.state = 'charge'; boss.stateT = 0; boss.n = 1; boss.dirX = 0; boss.dirY = -1;
    boss.y = (w.floor.bossRoom!.ty + 1) * TILE;
    run(w, 0.5);
    expect(boss.stunT).toBeGreaterThan(0);
  });
});

describe('blackjack', () => {
  const card = (rank: number, suit = 0) => suit * 13 + rank; // rank 0 = Ace, 9 = ten, 12 = King
  it('adds up hands, counting aces as 1 or 11', () => {
    expect(handValue([card(0), card(12)])).toBe(21);
    expect(handValue([card(0), card(0, 1), card(8)])).toBe(21);
    expect(handValue([card(9), card(5), card(0)])).toBe(17);
    expect(handValue([card(12), card(11), card(4)])).toBe(25);
  });
  it('can be played at the table on the rest floor', () => {
    const w = createWorld(5);
    enterFloor(w, REST);
    const p = w.players[0];
    const t = w.floor.props.find((q) => q.kind === 'blackjack')!;
    p.x = t.x; p.y = t.y + TILE;
    run(w, 0.02, () => ({ interact: true }));
    expect(p.menu?.kind).toBe('blackjack');
    run(w, 0.02, () => ({ actions: [{ type: 'blackjack', move: 'betUp' }, { type: 'blackjack', move: 'deal' }] }));
    expect(p.bj).not.toBeNull();
    expect(p.bj!.bet).toBe(BLACKJACK.bets[BLACKJACK.defaultBetIdx + 1]);
    // walking away mid-hand resolves it
    run(w, 0.02, () => ({ interact: true }));
    expect(p.bj!.phase).toBe('done');
    expect(p.menu).toBeNull();
  });
  it('pays out correctly over many hands', () => {
    const w = createWorld(8);
    const p = w.players[0];
    p.chips = 100000;
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const before = p.chips;
      blackjackMove(w, p, 'deal');
      const h = p.bj!;
      const baseBet = h.bet;
      if (h.phase === 'player' && handValue(h.player) === 11 && i % 2) blackjackMove(w, p, 'double');
      while (h.phase === 'player') blackjackMove(w, p, handValue(h.player) < 17 ? 'hit' : 'stand');
      seen.add(h.result);
      const pv = handValue(h.player), dv = handValue(h.dealer);
      const expected = h.result === 'blackjack' ? Math.floor(baseBet * 2.5) - baseBet : h.result === 'win' ? h.bet : h.result === 'push' ? 0 : -h.bet;
      expect(p.chips - before).toBe(expected);
      if (h.result === 'bust') expect(pv).toBeGreaterThan(21);
      if (h.result === 'win') expect(dv > 21 || pv > dv).toBe(true);
      if (h.result === 'lose') expect(dv <= 21 && dv > pv).toBe(true);
      if (h.result === 'push') expect(pv).toBe(dv);
      if (h.result === 'blackjack') expect(h.player.length === 2 && pv === 21).toBe(true);
      if (h.result !== 'bust' && h.result !== 'blackjack' && !(h.player.length === 2 && pv === 21)) expect(dv).toBeGreaterThanOrEqual(17);
    }
    expect([...seen].sort()).toEqual(['blackjack', 'bust', 'lose', 'push', 'win']);
    // the house has a small edge: nobody gets rich or ruined in 2000 minimum-ish bets
    expect(Math.abs(p.chips - 100000)).toBeLessThan(8000);
  });
  it('cannot bet chips you do not have', () => {
    const w = createWorld(8);
    const p = w.players[0];
    p.chips = 3;
    blackjackMove(w, p, 'deal');
    expect(p.bj).toBeNull();
    expect(p.chips).toBe(3);
  });
});

describe('whole-run smoke test', () => {
  it('a button-mashing bot can play every floor without the rules breaking', () => {
    for (const seed of [11, 22]) {
      const w = createWorld(seed);
      const rng = rngOf(createWorld(seed + 1000));
      for (let floor = 0; floor < RUN_FLOORS.length; floor++) {
        if (floor) { w.status = 'playing'; w.players[0].dead = false; w.players[0].hp = 100; enterFloor(w, floor); }
        // drop the bot into the thick of it so the mashing actually meets enemies
        const first = w.enemies.find((e) => !e.bossRoom && e.type !== 'security');
        if (first) { w.players[0].x = first.x + 150; w.players[0].y = first.y; }
        let cmd: Partial<InputCmd> = {};
        for (let i = 0; i < 60 * 40; i++) {
          if (i % 20 === 0) {
            const p = w.players[0];
            const e = w.enemies.slice().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
            cmd = {
              moveX: rng.range(-1, 1), moveY: rng.range(-1, 1), fire: rng.chance(0.7), throwHeld: rng.chance(0.3), dash: rng.chance(0.2), parry: rng.chance(0.2), switchWeapon: rng.chance(0.05),
              reload: rng.chance(0.1), interact: rng.chance(0.05), chipNext: rng.chance(0.1), aimX: e ? e.x : p.x + 50, aimY: e ? e.y : p.y,
              actions: rng.chance(0.2) ? [{ type: 'spin' }, { type: 'lock', what: rng.chance(0.5) ? 'slot' : 'line', index: rng.int(0, 3) }, { type: 'buy', item: 'health' }, { type: 'blackjack', move: rng.pick(['deal', 'hit', 'stand', 'double', 'betUp', 'betDown'] as const) }] : [],
            };
          }
          step(w, { 0: { ...emptyInput(), ...cmd } });
          w.events.length = 0;
          if (w.players[0].dead || w.status !== 'playing') { w.players[0].dead = false; w.players[0].hp = 100; w.status = 'playing'; }
        }
        const p = w.players[0];
        for (const v of [p.x, p.y, p.hp, p.chips, p.mag, p.reserve]) expect(Number.isFinite(v)).toBe(true);
        expect(p.chips).toBeGreaterThanOrEqual(0);
      }
    }
  }, 120000);
});
