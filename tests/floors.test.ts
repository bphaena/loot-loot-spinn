// The tower: which floors come when, that nothing on them is out of reach, the boss tricks, the ride, endless mode.
import { describe, expect, it } from 'vitest';
import { LAP, TILE } from '../src/data/balance';
import { COASTER } from '../src/data/coaster';
import { EARLY_POOL, LATE_POOL } from '../src/data/floors';
import { boardCoaster } from '../src/sim/coaster';
import { armour, blocked, hurtEnemy, spawnPickup, spawnProjectile } from '../src/sim/core';
import { tileAt, tileHeight } from '../src/sim/map';
import { createWorld, enterFloor } from '../src/sim/sim';
import type { World } from '../src/sim/types';
import { bossFight, run } from './kit';

const themes = (seed: number, n: number) => { const w = createWorld(seed), out: string[] = []; for (let i = 0; i < n; i++) { if (i) enterFloor(w, i, w.floor.next[0]); out.push(w.floor.def.theme); } return out; };

describe('the climb', () => {
  it('casino, three early themes, the rest floor, three late themes, the vault, the penthouse, the roof', () => {
    const t = themes(3, LAP);
    expect(t[0]).toBe('casino'); expect(t.slice(1, 4).sort()).toEqual([...EARLY_POOL].sort());
    expect(t[4]).toBe('rest'); expect(t.slice(5, 8).sort()).toEqual([...LATE_POOL].sort());
    expect(t.slice(8)).toEqual(['vault', 'penthouse', t[10]]);
  });
  it('everything worth reaching can be reached, on every floor', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const w = createWorld(seed);
      for (let i = 0; i < LAP + 3; i++) {
        enterFloor(w, i);
        const f = w.floor, seen = new Uint8Array(f.w * f.h), q = [Math.floor(w.players[0].x / TILE) + Math.floor(w.players[0].y / TILE) * f.w];
        seen[q[0]] = 1;
        while (q.length) { const c = q.pop()!, x = c % f.w, y = (c - x) / f.w; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, k = nx + ny * f.w; if (nx < 0 || ny < 0 || nx >= f.w || ny >= f.h || seen[k] || tileHeight(tileAt(f, nx, ny)) > 0) continue; seen[k] = 1; q.push(k); } }
        for (const pr of f.props) if (pr.machine || ['elevator', 'cashier', 'blackjack', 'coaster', 'hat', 'buffetTable'].includes(pr.kind)) {
          const x = Math.floor(pr.x / TILE), y = Math.floor(pr.y / TILE); let ok = false;
          for (let b = -1; b <= 2; b++) for (let a = -1; a <= 1; a++) if (seen[x + a + (y + b) * f.w]) ok = true;
          expect(ok, `seed ${seed} floor ${i + 1} ${f.def.theme}: ${pr.kind}`).toBe(true);
        }
      }
    }
  });
  it('every floor has slot machines', () => {
    for (let seed = 1; seed <= 6; seed++) { const w = createWorld(seed); for (let i = 0; i < LAP; i++) { enterFloor(w, i); expect(w.floor.props.filter((q) => q.machine).length, `floor ${i + 1}`).toBeGreaterThanOrEqual(1); } }
  });
  it('cash out on the roof and you win; keep climbing and it never ends', () => {
    const go = (choice: 'cashOut' | 'climb') => { const w = createWorld(2); enterFloor(w, LAP - 1); const p = w.players[0], el = w.floor.props.find((q) => q.kind === 'elevator')!; p.x = el.x; p.y = el.y + 48; run(w, 0.02, () => ({ interact: true })); run(w, 0.02, () => ({ actions: [{ type: 'elevator', choice }] })); return w; };
    expect(go('cashOut').status).toBe('won');
    const w = go('climb'); expect(w.status).toBe('playing'); expect(w.floorIndex).toBe(LAP);
    const hp = (floor: number) => { enterFloor(w, floor); return Math.max(...w.enemies.filter((e) => e.bossRoom).map((e) => e.maxHp)); };
    const a = hp(LAP), b = hp(LAP * 2), c = hp(LAP * 3);
    expect(b).toBeGreaterThan(a * 2); expect(c).toBeGreaterThan(b * 2);
    enterFloor(w, LAP + 1); expect(w.floor.rule).not.toBe('');
  });
});

describe('bosses have a trick, and holding the trigger is not it', () => {
  const drop = (w: World, e: { x: number; y: number }) => spawnProjectile(w, { kind: 'chip', fromPlayer: true, ownerId: 0, x: e.x, y: e.y + 4, vx: 0, vy: -10, damage: 1, radius: 10, life: 0.3, chipIdx: 0, chipValue: 1 });
  it('the Groom hides behind his bachelors', () => {
    const { w, boss } = bossFight(0, 'casino');
    expect(armour(w, boss)).toBeLessThan(0.5);
    for (const e of w.enemies) if (e.type === 'bachelor') e.dead = true;
    expect(armour(w, boss)).toBe(1);
  });
  it('Clawdia is armoured until a thrown chip pops her open', () => {
    const { w, boss } = bossFight(1, 'gift');
    expect(armour(w, boss)).toBeLessThan(0.5);
    boss.cd2 = 0; drop(w, boss); run(w, 0.1);
    expect(armour(w, boss)).toBeGreaterThan(1);
  });
  it('Deep Tissue and Anita are armoured too', () => {
    for (const [i, t] of [[2, 'spa'], [3, 'drag']] as const) { const { w, boss } = bossFight(i, t); run(w, 1.2); if (boss.state !== 'chargeWind') boss.open = 0; expect(armour(w, boss)).toBeLessThan(0.5); boss.open = 1; expect(armour(w, boss)).toBeGreaterThan(1); }
  });
  it('Big Pharma is protected by his drip bags', () => {
    const { w, boss } = bossFight(6, 'clinic'); run(w, 0.2);
    expect(armour(w, boss)).toBeLessThan(0.3);
    for (const e of w.enemies) if (e.type === 'dripbag') e.dead = true;
    expect(armour(w, boss)).toBe(1);
  });
  it('Big Casino: bodyguards first', () => {
    const { w, boss } = bossFight(9, 'penthouse');
    expect(boss.type).toBe('bigcasino'); run(w, 0.5);
    expect(armour(w, boss)).toBeLessThan(0.5);
  });
  it('no gun, however silly, ends a boss in a blink', () => {
    const { w, p, boss } = bossFight(8, 'vault'); let t = 0;
    boss.state = 'dazed';
    while (!boss.dead && t < 60) { hurtEnemy(w, boss, boss.maxHp * 0.02, p); t += 1 / 60; boss.recent *= Math.exp(-1 / 60); }
    expect(t).toBeGreaterThan(3);
  });
});

describe('the High Roller Coaster', () => {
  it('drives itself, cannot kill you, and puts you back where you were', () => {
    const w = createWorld(4), p = w.players[0]; enterFloor(w, 4);
    const x = p.x, gun = p.weapon; p.hp = 5; boardCoaster(w, p);
    expect(p.weapon).not.toBe(gun);
    for (let i = 0; i < 80 && w.floor.coaster; i++) run(w, 1);
    expect(w.floor.coaster).toBeNull(); expect(p.dead).toBe(false); expect(p.weapon).toBe(gun); expect(Math.abs(p.x - x)).toBeLessThan(5);
  });
  it('a good score wins prizes you cannot get anywhere else', () => {
    const w = createWorld(4), p = w.players[0]; enterFloor(w, 4); boardCoaster(w, p);
    w.floor.coaster!.score = COASTER.tiers[3].score + 5000; w.floor.coaster!.dist = w.floor.coaster!.length - 5; w.floor.coaster!.t = 10;
    run(w, 3);
    expect(p.picks.length).toBe(3); expect(p.picks[0].title).toContain('RIDE EXCLUSIVE');
  });
});

describe('loot on the floor', () => {
  it('never lands inside a pillar or a wall', () => {
    const w = createWorld(3, ['kenny']); enterFloor(w, 7, 'clinic');
    const f = w.floor; let walls = 0;
    for (let ty = 1; ty < f.h - 1; ty++) for (let tx = 1; tx < f.w - 1; tx++) {
      const x = (tx + 0.5) * 48, y = (ty + 0.5) * 48;
      const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !blocked(f, x + a * 48, y + b * 48, 12, 0, false));
      if (!open || !blocked(f, x, y, 12, 0, false)) continue;
      walls++; const k = spawnPickup(w, 'gear', x, y, 0); expect(blocked(f, k.x, k.y, 12, 0, false)).toBe(false);
    }
    expect(walls).toBeGreaterThan(20);
  });
});

describe('chain reactions', () => {
  it('parrying beside a countering Pit Boss with a Disco Ball cannot flood the room', () => {
    const { w, p, boss } = bossFight(8, 'vault', 'kenny');
    p.charms.discoball = 1; w.enemies = [boss];
    let most = 0;
    for (let i = 0; i < 90; i++) {
      Object.assign(boss, { state: 'counter', stateT: 0.1, x: p.x + 40, y: p.y }); p.parryT = 0.2;
      if (i % 10 === 0) spawnProjectile(w, { kind: 'bullet', fromPlayer: true, ownerId: p.id, x: p.x + 20, y: p.y, vx: 300, vy: 0, damage: 5 });
      run(w, 1 / 60); most = Math.max(most, w.projectiles.length);
    }
    expect(w.stats.parries).toBeGreaterThan(0);
    expect(most).toBeLessThan(150);
  });
});
