// The new boss moves: each one has a way to beat it, and each one costs you something if you ignore it.
import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/data/balance';
import { ENEMIES } from '../src/data/enemies';
import { plinko } from '../src/sim/bosses';
import { tileAtWorld } from '../src/sim/map';
import { T_COLD, type Enemy, type Player, type World } from '../src/sim/types';
import { bossFight, run } from './kit';

/** The boss alone with you, about to do one thing. */
function about(floor: number, theme: string, state: string, set: Partial<Enemy> = {}): { w: World; p: Player; boss: Enemy } {
  const q = bossFight(floor, theme);
  q.w.enemies = [q.boss]; q.w.zones.length = 0; q.w.projectiles.length = 0;
  Object.assign(q.boss, { state, stateT: 0, n: 0, cd: 99, stunT: 0, ...set });
  return q;
}
const until = (w: World, ok: () => boolean, most = 12): boolean => { for (let t = 0; t < most; t += 0.05) { if (ok()) return true; run(w, 0.05); } return ok(); };

describe('the Groom throws the bouquet', () => {
  const ai = ENEMIES.groom.ai;
  it('lands close enough to walk to; catch it and he is stunned', () => {
    const { w, p, boss } = about(0, 'casino', 'bouquetWind');
    expect(until(w, () => boss.state === 'bouquet')).toBe(true);
    expect(Math.hypot(boss.homeX - p.x, boss.homeY - p.y)).toBeLessThan(PLAYER.speed * ai.bouquetTime);
    p.x = boss.homeX; p.y = boss.homeY;
    expect(until(w, () => boss.stunT > 1)).toBe(true); expect(w.projectiles.some((q) => q.kind === 'feather')).toBe(false);
  });
  it('miss it and it bursts into petals', () => {
    const { w, p, boss } = about(0, 'casino', 'bouquetWind');
    until(w, () => boss.state === 'bouquet'); boss.homeX = p.x + 400; boss.homeY = p.y;
    expect(until(w, () => boss.state === 'chase')).toBe(true);
    expect(boss.stunT).toBeLessThanOrEqual(0); expect(w.projectiles.filter((q) => q.kind === 'feather').length).toBe(ai.petals);
  });
});

describe('the Speed Dealer puts your money on the floor', () => {
  it('stand in the circle and it comes back to you, and only what he took', () => {
    const { w, p, boss } = about(5, 'highlimit', 'anteWind', { pot: 400 }); p.chips = 1000;
    expect(until(w, () => boss.state === 'ante')).toBe(true);
    const sum = p.chips + boss.pot, before = p.chips;
    until(w, () => { p.x = boss.homeX; p.y = boss.homeY; return boss.state !== 'ante'; });
    expect(boss.stunT).toBeGreaterThan(0); expect(p.chips).toBeGreaterThan(before); expect(p.chips + boss.pot).toBe(sum);
  });
  it('leave it and he keeps it', () => {
    const { w, p, boss } = about(5, 'highlimit', 'anteWind', { pot: 400 }); p.chips = 1000;
    until(w, () => boss.state === 'ante'); boss.homeX = p.x + 500; const pot = boss.pot;
    expect(until(w, () => boss.state !== 'ante')).toBe(true); expect(boss.pot).toBeGreaterThanOrEqual(pot); expect(boss.stunT).toBeLessThanOrEqual(0);
  });
});

describe('Deep Tissue turns the heat up', () => {
  const pool = (w: World) => { const b = w.floor.bossRoom!; for (let y = b.ty; y < b.ty + b.th; y++) for (let x = b.tx; x < b.tx + b.tw; x++) if (tileAtWorld(w.floor, (x + 0.5) * TILE, (y + 0.5) * TILE) === T_COLD) return { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }; return null; };
  it('the water is safe, the floor is not, and he comes for you straight after', () => {
    for (const wet of [true, false]) {
      const { w, p, boss } = about(2, 'spa', 'saunaWind'), c = pool(w)!;
      if (wet) { p.x = c.x; p.y = c.y; }
      const hp = p.hp; expect(until(w, () => boss.state === 'chargeWind')).toBe(true);
      if (wet) expect(p.hp).toBe(hp); else expect(p.hp).toBeLessThan(hp);
    }
  });
  it('gives everybody time to walk to the water, from anywhere in the room', () => {
    const { w, p, boss } = about(2, 'spa', 'saunaWind'), b = w.floor.bossRoom!;
    for (const [fx, fy] of [[0.5, 0.45], [0.5, 0.97], [0.02, 0.5], [0.98, 0.03]]) {
      Object.assign(boss, { state: 'saunaWind', stateT: 0, stunT: 0 }); p.x = (b.tx + b.tw * fx) * TILE; p.y = (b.ty + b.th * fy) * TILE; p.hp = 1e6;
      until(w, () => boss.state === 'sauna');
      let near = 1e9; for (let y = b.ty; y < b.ty + b.th; y++) for (let x = b.tx; x < b.tx + b.tw; x++) if (w.floor.tiles[y * w.floor.w + x] === T_COLD) near = Math.min(near, Math.hypot((x + 0.5) * TILE - p.x, (y + 0.5) * TILE - p.y));
      expect(near / PLAYER.speed).toBeLessThan(boss.a - 0.5);
    }
  });
});

describe('the Pit Boss has a safe dropped', () => {
  const ai = ENEMIES.pitboss.ai;
  it('bring him under it and it lands on him; it can be walked out of', () => {
    const { w, p, boss } = about(8, 'vault', 'safeWind');
    until(w, () => boss.state === 'safe'); p.x = boss.x + 60; p.y = boss.y; boss.homeX = p.x; boss.homeY = p.y;
    expect(until(w, () => boss.state === 'safeDrop')).toBe(true);
    expect(w.zones.some((z) => z.look === 'safe')).toBe(true); expect(ai.safeRadius + PLAYER.radius).toBeLessThan(PLAYER.speed * ai.safeDelay);
    expect(until(w, () => boss.stunT > 1)).toBe(true);
  });
  it('keep away from him and it only misses', () => {
    const { w, p, boss } = about(8, 'vault', 'safeDrop', { stateT: 0 }); boss.homeX = p.x + 500; boss.homeY = boss.y; boss.x = p.x - 100;
    expect(until(w, () => boss.state === 'chase')).toBe(true); expect(boss.stunT).toBeLessThanOrEqual(0);
  });
});

describe('Big Casino drops the balls', () => {
  it('the balls go off from top to bottom, and there is always floor between them', () => {
    const { w, p, boss } = bossFight(9, 'penthouse'), b = w.floor.bossRoom!;
    for (let i = 0; i < 20; i++) {
      w.zones.length = 0; plinko(w, boss, p, 1);
      const top = Math.min(...w.zones.map((z) => z.y)), low = Math.max(...w.zones.map((z) => z.y)), first = (y: number) => Math.min(...w.zones.filter((z) => z.y === y).map((z) => z.delay));
      expect(first(low)).toBeGreaterThan(first(top) + 0.8);
      // somewhere safe within a second's walk, whatever goes off next
      let safe = false; for (let a = 0; a < 6.28 && !safe; a += 0.2) for (let d = 0; d <= 180; d += 12) { const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (!w.zones.some((z) => Math.hypot(z.x - x, z.y - y) < z.r + PLAYER.radius)) { safe = true; break; } }
      expect(safe).toBe(true); expect(w.zones.every((z) => z.x > b.tx * TILE - 1 && z.x < (b.tx + b.tw) * TILE + 1)).toBe(true);
    }
  });
});

it('every one of these moves turns up in a real fight', () => {
  for (const [floor, theme, state] of [[0, 'casino', 'bouquet'], [2, 'spa', 'sauna'], [5, 'highlimit', 'ante'], [8, 'vault', 'safe'], [9, 'penthouse', 'plinko']] as [number, string, string][]) {
    const { w, p, boss } = bossFight(floor, theme); p.chips = 5000; let seen = false;
    for (let i = 0; i < 700 && !seen; i++) { p.hp = 1e6; if (boss.type === 'bigcasino' && boss.phase < 3) boss.hp = boss.maxHp * 0.3; else boss.hp = Math.max(boss.hp, boss.maxHp * 0.9); run(w, 0.1); seen = boss.state === state; }
    expect(seen, `${boss.type} ${state}`).toBe(true);
  }
}, 40000);
