// Automated checks of the game rules for Milestone 1. Run with: npm test
import { describe, expect, it } from 'vitest';
import { CASHIER, CHIP_DENOMS, FALL, KENNY, PLAYER, TILE } from '../src/data/balance';
import { ENEMIES } from '../src/data/enemies';
import { RUN_FLOORS } from '../src/data/floors';
import { RARITIES } from '../src/data/rarities';
import { GEAR_TUNING } from '../src/data/weapons';
import { hurtEnemy, rngOf } from '../src/sim/core';
import { spawnEnemy } from '../src/sim/enemies';
import { applySpin, effectiveStats, rollGear, rollSpin, spinCost } from '../src/sim/gear';
import { center } from '../src/sim/map';
import { createWorld, enterFloor, step, STEP } from '../src/sim/sim';
import { emptyInput, T_TABLE, type InputCmd, type World } from '../src/sim/types';

function run(w: World, seconds: number, input: (t: number) => Partial<InputCmd> = () => ({})) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) step(w, { 0: { ...emptyInput(), aimX: w.players[0].x + 100, aimY: w.players[0].y, ...input(i * STEP) } });
}
/** A quiet world: no enemies, so a test can set up exactly what it needs. */
function quiet(seed = 7, floor = 0): World {
  const w = createWorld(seed);
  if (floor) enterFloor(w, floor);
  w.enemies = [];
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

describe('moving, shooting, reloading, jumping', () => {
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
    expect(p.reserve).toBeLessThan(168);
    run(w, 0.02, () => ({ reload: true }));
    run(w, 2);
    expect(p.mag).toBe(effectiveStats(p.weapon).magSize);
    expect(p.weapon.durability).toBeLessThan(GEAR_TUNING.maxDurability);
  });
  it('jumps into the air and lands without fall damage', () => {
    const w = quiet();
    const p = w.players[0];
    run(w, 0.02, () => ({ jump: true }));
    run(w, 0.2);
    expect(p.z).toBeGreaterThan(15);
    run(w, 1);
    expect(p.z).toBe(0);
    expect(p.hp).toBe(p.maxHp);
  });
  it('a table blocks walking but can be jumped onto', () => {
    const w = quiet();
    const p = w.players[0];
    const tx = Math.floor(p.x / TILE) + 2, ty = Math.floor(p.y / TILE);
    w.floor.tiles[ty * w.floor.w + tx] = T_TABLE;
    run(w, 1, () => ({ moveX: 1 }));
    expect(p.x).toBeLessThan(tx * TILE);
    run(w, 0.02, () => ({ jump: true, moveX: 1 }));
    run(w, 0.3, () => ({ moveX: 1 }));
    run(w, 0.6);
    expect(Math.floor(p.x / TILE)).toBe(tx);
    expect(p.z).toBeGreaterThan(0);
  });
  it('a long fall hurts, and a boosted fall hurts half as much', () => {
    const fall = (boosted: boolean) => {
      const w = quiet();
      const p = w.players[0];
      p.z = 200; p.onGround = false; p.peakZ = 200; p.boostedFall = boosted;
      run(w, 2);
      return p.maxHp - p.hp;
    };
    const full = fall(false);
    expect(full).toBeCloseTo((200 - FALL.safeDrop) * FALL.damagePerPixel, -1);
    expect(fall(true)).toBeCloseTo(full / 2, -1);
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
      expect(w.enemies.filter((e) => e.type === 'groom').length).toBe(1);
      expect(w.enemies.filter((e) => e.type === 'bachelor').length).toBe(ENEMIES.groom.ai.partySize);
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
    enterFloor(w, 1);
    const p = w.players[0];
    expect(RUN_FLOORS[1].kind).toBe('rest');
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
    enterFloor(w, 1);
    const p = w.players[0];
    const el = w.floor.props.find((q) => q.kind === 'elevator')!;
    p.x = el.x; p.y = el.y + TILE;
    run(w, 0.02, () => ({ interact: true }));
    expect(w.floorIndex).toBe(2);
    expect(w.enemies[0].type).toBe('pitboss');
  });
  it('the casino elevator stays locked until the groom is beaten', () => {
    const w = createWorld(5);
    const p = w.players[0];
    const el = w.floor.props.find((q) => q.kind === 'elevator')!;
    expect(el.open).toBe(false);
    hurtEnemy(w, w.enemies.find((e) => e.type === 'groom')!, 99999, p);
    expect(el.open).toBe(true);
  });
});

describe('Pit Boss (D29)', () => {
  it('counters a wound-up attack and throws it back', () => {
    const w = createWorld(9);
    enterFloor(w, 2);
    const p = w.players[0];
    const boss = w.enemies[0];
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
  it('drops no chips, and beating him wins the run', () => {
    const w = createWorld(9);
    enterFloor(w, 2);
    hurtEnemy(w, w.enemies[0], 1e6, w.players[0]);
    expect(w.pickups.filter((k) => k.kind === 'chips').length).toBe(0);
    expect(w.status).toBe('won');
  });
});

describe('whole-run smoke test', () => {
  it('a button-mashing bot can play every floor without the rules breaking', () => {
    for (const seed of [11, 22, 33]) {
      const w = createWorld(seed);
      const rng = rngOf(createWorld(seed + 1000));
      for (let floor = 0; floor < RUN_FLOORS.length; floor++) {
        if (floor) { w.status = 'playing'; w.players[0].dead = false; w.players[0].hp = 100; enterFloor(w, floor); }
        let cmd: Partial<InputCmd> = {};
        for (let i = 0; i < 60 * 90; i++) {
          if (i % 20 === 0) {
            const e = w.enemies[0];
            const p = w.players[0];
            cmd = {
              moveX: rng.range(-1, 1), moveY: rng.range(-1, 1), fire: rng.chance(0.7), throwHeld: rng.chance(0.3), jump: rng.chance(0.2),
              reload: rng.chance(0.1), interact: rng.chance(0.05), chipNext: rng.chance(0.1), aimX: e ? e.x : p.x + 50, aimY: e ? e.y : p.y,
              actions: rng.chance(0.2) ? [{ type: 'spin' }, { type: 'buy', item: 'health' }] : [],
            };
          }
          step(w, { 0: { ...emptyInput(), ...cmd } });
          w.events.length = 0;
          if (w.players[0].dead) { w.players[0].dead = false; w.players[0].hp = 100; w.status = 'playing'; }
        }
        const p = w.players[0];
        for (const v of [p.x, p.y, p.z, p.hp, p.chips, p.mag, p.reserve]) expect(Number.isFinite(v)).toBe(true);
        expect(p.chips).toBeGreaterThanOrEqual(0);
        expect(w.enemies.length).toBeLessThan(40);
      }
    }
  });
});
