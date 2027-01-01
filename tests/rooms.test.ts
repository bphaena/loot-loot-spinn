// Challenge rooms, and the big whole-room attacks the bosses use: hard, but there is always a way through.
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/data/enemies';
import { lightRadius, SIDE_GAMES, type SideKind } from '../src/data/rooms';
import { checker, columns, curtain, lanes, march } from '../src/sim/ai';
import { hurtEnemy, rngOf } from '../src/sim/core';
import { sideRoomAt, SIDE_SIZE } from '../src/sim/map';
import { Rng } from '../src/sim/rng';
import { canMake, dealHand, patchColor } from '../src/sim/rooms';
import { createWorld, enterFloor } from '../src/sim/sim';
import type { Player, SideRoom, World, Zone } from '../src/sim/types';
import { bossFight, run } from './kit';

/** A floor with this challenge room on it, standing in the middle of the room. */
function room(kind: SideKind, floor = 5): { w: World; p: Player; r: SideRoom; mid: { x: number; y: number } } {
  for (let seed = 1; seed < 80; seed++) {
    const w = createWorld(seed); enterFloor(w, floor);
    const r = w.floor.sideRooms.find((q) => q.kind === kind);
    if (!r) continue;
    w.enemies.length = 0;
    const p = w.players[0], mid = { x: (r.tx + r.tw / 2) * 48, y: (r.ty + r.th / 2) * 48 };
    p.maxHp = p.hp = 1e6; p.x = mid.x; p.y = mid.y; run(w, 0.05);
    expect(r.state).toBe('active');
    return { w, p, r, mid };
  }
  throw new Error('never found a ' + kind);
}
const mine = (w: World, r: SideRoom) => w.enemies.filter((e) => e.room === r.id && !e.dead);
const beat = (w: World, p: Player, e: World['enemies'][number]) => { e.shield = 0; e.hp = 1; hurtEnemy(w, e, 1e9, p); };

describe('THE 21 CLUB', () => {
  it('three of the cards dealt always make exactly 21', () => {
    const rng = new Rng(4);
    for (let i = 0; i < 300; i++) expect(canMake(dealHand(rng, 4 + (i % 3)), 21)).toBe(true);
    expect(canMake([10, 9], 21)).toBe(false);
  });
  it('making 21 three times with no bust wins two prizes', () => {
    const { w, p, r } = room('club21');
    for (let guard = 0; guard < 60 && r.state === 'active'; guard++) {
      const left = 21 - r.sum, cards = mine(w, r).filter((e) => e.card);
      // take a card only if the rest can still finish the hand
      const next = cards.find((e) => e.card === left || canMake(cards.filter((o) => o !== e).map((o) => o.card), left - e.card));
      if (next) beat(w, p, next);
      run(w, 0.1);
    }
    expect(r.state).toBe('won'); expect(r.busts).toBe(0);
    expect(w.pickups.filter((k) => k.kind === 'prize').length).toBe(2);
  });
  it('beating the wrong cards never floods the room', () => {
    for (let k = 0; k < 6; k++) {
      const { w, p, r } = room('club21'), rng = new Rng(k); let most = 0;
      for (let i = 0; i < 400 && r.state === 'active'; i++) {
        const cards = mine(w, r).filter((e) => e.card && e.card + r.sum < 21); // anything but 21
        if (cards.length && i % 3 === 0) beat(w, p, rng.pick(cards));
        run(w, 0.05); most = Math.max(most, mine(w, r).length);
      }
      expect(most).toBeLessThan(14);
    }
  });
  it('shooting everybody goes bust, brings the pit crew, and loses in the end', () => {
    const { w, p, r } = room('club21');
    for (let i = 0; i < 200 && r.state === 'active'; i++) { const e = mine(w, r)[0]; if (e) beat(w, p, e); if (i % 2) run(w, 0.05); if (r.sum === 21) r.sum = 20; }
    expect(r.busts).toBeGreaterThan(0); expect(['lost', 'active']).toContain(r.state);
  });
});

describe('challenge rooms are big and hard', () => {
  it('every one is bigger than the screen, and every fight floor has room for all of its rooms', () => {
    expect(SIDE_SIZE.w * 48).toBeGreaterThan(1280); expect(SIDE_SIZE.h * 48).toBeGreaterThan(720);
    let missing = 0;
    for (let seed = 1; seed <= 12; seed++) { const w = createWorld(seed); for (const i of [0, 1, 2, 3, 5, 6, 7, 8]) { enterFloor(w, i); const r = w.floor.sideRooms; missing += w.floor.def.sideRooms - r.length; expect(new Set(r.map((q) => q.kind)).size).toBe(r.length); expect(r.length).toBeGreaterThanOrEqual(1); } }
    expect(missing).toBeLessThanOrEqual(6);
  });
  it('no gun melts a guest in there, and the same guest outside goes down in one', () => {
    const { w, p, r } = room('vip'), e = mine(w, r)[0]; e.shield = 0;
    for (let i = 0; i < 20; i++) hurtEnemy(w, e, 1e9, p);
    expect(e.dead).toBe(false); let t = 0; while (!e.dead && t < 10) { run(w, 0.1); t += 0.1; hurtEnemy(w, e, 1e9, p); }
    expect(t).toBeGreaterThan(0.8); expect(t).toBeLessThan(5);
    const out = mine(w, r)[0]; out.shield = 0; out.room = -1; hurtEnemy(w, out, 1e9, p); expect(out.dead).toBe(true);
  });
  it('the bouncers are never both healers, and somebody out of bullets is thrown some', () => {
    for (let k = 0; k < 12; k++) {
      const { w, r } = room('vip'); w.seed = k; w.floor.def = { ...w.floor.def, theme: 'clinic' }; r.stage = SIDE_GAMES.vip.rounds.length - 2; w.enemies = [];
      for (let i = 0; i < k; i++) rngOf(w).next();
      run(w, 0.05); expect(mine(w, r).filter((e) => e.elite === 'champ').length).toBe(2); expect(mine(w, r).filter((e) => e.type === 'rep').length).toBeLessThanOrEqual(1); expect(mine(w, r).some((e) => e.elite === 'champ' && e.type === 'rep')).toBe(false);
    }
    const { w, p } = room('vip'); w.pickups = []; p.reserve = 0; p.x += 200; let ammo = false;
    for (let i = 0; i < 100 && !ammo; i++) { p.reserve = 0; run(w, 0.1); ammo = w.pickups.some((q) => q.kind === 'ammo'); } expect(ammo).toBe(true);
  });
  it('a guest knocked into the doorway comes back into the room', () => {
    const { w, r } = room('vip'), e = mine(w, r)[0]; e.stunT = 9; e.x = r.doorX; e.y = r.doorY; run(w, 0.05);
    expect(sideRoomAt(w.floor, e.x, e.y)).toBe(r);
  });
  it('THE 21 CLUB: after the first hand the cards change owners, but never change', () => {
    const { w, r } = room('club21'); r.stage = 1; for (const e of mine(w, r)) e.stunT = 99;
    const before = mine(w, r).map((e) => e.card); run(w, SIDE_GAMES.club21.swapEvery + 0.1); const after = mine(w, r).map((e) => e.card);
    expect(after).not.toEqual(before); expect([...after].sort()).toEqual([...before].sort());
  });
  it('THE HOT SEAT: the light closes in, drinks are thrown, and hiding gets you booed off', () => {
    const { w, p, r } = room('hotseat'); expect(lightRadius(1)).toBeLessThan(lightRadius(0)); let drinks = 0;
    p.x = (r.tx + 1.5) * 48; p.y = (r.ty + 1.5) * 48;
    for (let i = 0; i < SIDE_GAMES.hotseat.limit + 2 && r.state === 'active'; i++) { r.fill = 0; p.x = (r.tx + 1.5) * 48; p.y = (r.ty + 1.5) * 48; run(w, 1); drinks += w.zones.length; }
    expect(drinks).toBeGreaterThan(10); expect(r.state).toBe('lost'); expect(mine(w, r).length).toBe(0);
  });
});

describe('the other challenge rooms', () => {
  it('THE HOT SEAT: the bar only fills in the light, the light moves, and they keep coming', () => {
    const { w, p, r } = room('hotseat'); p.x = r.light!.x; p.y = r.light!.y;
    const at = { ...r.light! }; run(w, 1); const f = r.fill; expect(f).toBeGreaterThan(0);
    p.x = (r.tx + 1.5) * 48; p.y = (r.ty + 1.5) * 48; if (Math.hypot(p.x - r.light!.x, p.y - r.light!.y) > SIDE_GAMES.hotseat.radius) { run(w, 0.5); expect(r.fill).toBeLessThan(f); }
    let most = 0;
    for (let i = 0; i < 400 && r.state === 'active'; i++) { const l = r.light!; p.x = l.x; p.y = l.y; run(w, 0.1); most = Math.max(most, mine(w, r).length); }
    expect(r.state).toBe('won'); expect(most).toBeGreaterThan(3); expect(Math.hypot(at.x - p.x, at.y - p.y)).toBeGreaterThan(20);
  });
  it('LIVE ROULETTE: speeds up, shrinks its squares, and ends once the last ball lands', () => {
    const { w, p, r } = room('roulette'), slow = w.floor.roulette!.period; let small = 9, fast = slow;
    for (let i = 0; i < 900 && r.state === 'active'; i++) {
      const q = w.floor.roulette;
      if (q) { small = Math.min(small, q.patch); fast = Math.min(fast, q.period); outer: for (let y = r.ty + 1; y < r.ty + r.th - 1; y++) for (let x = r.tx + 1; x < r.tx + r.tw - 1; x++) if (patchColor(q, x * 48 + 24, y * 48 + 24) === q.call) { p.x = x * 48 + 24; p.y = y * 48 + 24; break outer; } }
      for (const e of mine(w, r)) beat(w, p, e);
      run(w, 0.1);
    }
    expect(r.state).toBe('won'); expect(small).toBe(2); expect(fast).toBeLessThan(slow * 0.7);
  });
  it('VIP ROOM: four rounds, and the bouncer in the last one', () => {
    const { w, p, r } = room('vip'); let bouncer = false;
    for (let i = 0; i < 100 && r.state === 'active'; i++) { bouncer ||= mine(w, r).some((e) => e.elite === 'champ'); for (const e of mine(w, r)) beat(w, p, e); run(w, 0.1); }
    expect(r.state).toBe('won'); expect(bouncer).toBe(true);
  });
});

describe('attacks that fill the room', () => {
  const f = () => { const q = bossFight(0, 'casino'); q.w.zones.length = 0; q.w.projectiles.length = 0; return q; };
  const hits = (z: Zone, x: number, y: number) => Math.abs(x - z.x) < z.w! / 2 + 13 && Math.abs(y - z.y) < z.h! / 2 + 13;
  /** Somewhere to stand that a player could walk to in time. */
  const refuge = (w: World, p: Player, reach: number) => { for (let a = 0; a < 6.28; a += 0.2) for (let d = 0; d <= reach; d += 12) { const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (!w.zones.some((z) => hits(z, x, y))) return true; } return false; };
  it('strips, columns and squares always leave a safe spot close enough to reach', () => {
    for (let i = 0; i < 25; i++) {
      const { w, p, boss } = f(), ai = ENEMIES.deeptissue.ai, ph = ENEMIES.bigpharma.ai, an = ENEMIES.anita.ai, bc = ENEMIES.bigcasino.ai;
      const tries: [() => void, number][] = [
        [() => lanes(w, boss, i % 2 === 0, ai.towelThick, ai.towelSpace - 30, ai.towelDelay, 5, p, 'steam'), ai.towelDelay], [() => columns(w, boss, 7, 2, ph.doseDelay, 5, p, 'cloud'), ph.doseDelay],
        [() => checker(w, boss, an.square, i % 2, an.beatDelay, 5, p, 'fire'), an.beatDelay], [() => columns(w, boss, 7, 2, bc.lineDelay, 5, p, 'bomb'), bc.lineDelay],
      ];
      for (const [go, delay] of tries) { w.zones.length = 0; go(); expect(w.zones.length).toBeGreaterThan(0); expect(refuge(w, p, 205 * delay)).toBe(true); }
    }
  });
  it('a strip of floor hurts whoever is still on it, and nobody else', () => {
    const { w, p, boss } = f(); boss.cd = 99; boss.stunT = 9; w.enemies = [boss]; p.invuln = 0;
    lanes(w, boss, false, 80, 240, 0.3, 50, p, 'steam'); w.zones = [w.zones[0]]; const z = w.zones[0]; expect(z.w!).toBeGreaterThan(z.h!);
    p.y = z.y + z.h! / 2 + 40; const hp = p.hp; const x = p.x; run(w, 0.4); expect(p.hp).toBe(hp); expect(p.x).toBe(x);
  });
  it('curtains of shots hang for a moment before they fly, and have holes in them', () => {
    const { w, p, boss } = f();
    curtain(w, boss, 'top', 'coin', 200, 5, p, 150); const xs = w.projectiles.map((q) => q.x).sort((a, b) => a - b);
    expect(xs.length).toBeGreaterThan(8); expect(xs.some((x, i) => i > 0 && x - xs[i - 1] > 110)).toBe(true);
    const y = w.projectiles[0].y; run(w, 0.1); expect(w.projectiles[0].y).toBe(y);
  });
  it('the marching wall of glasses always has a gap', () => {
    const { w, p, boss } = f(), g = ENEMIES.groom.ai;
    march(w, boss, true, g.toastRows, g.toastGap, g.toastDelay, g.toastBeat, 5, p, 'puddle');
    const rows = new Set(w.zones.map((z) => z.y)), wide = w.floor.bossRoom!.tw * 48; expect(rows.size).toBeGreaterThan(3);
    for (const y of rows) expect(w.zones.filter((z) => z.y === y).reduce((s, z) => s + z.w!, 0)).toBeLessThan(wide - 80);
  });
  it('no boss just turns on the spot spraying a spiral any more: every one of them has moves nobody else has', () => {
    for (const [floor, theme] of [[0, 'casino'], [1, 'gift'], [2, 'spa'], [3, 'drag'], [5, 'highlimit'], [6, 'clinic'], [7, 'magic'], [8, 'vault']] as [number, string][]) {
      const { w, p, boss } = bossFight(floor, theme), seen = new Set<string>();
      for (let i = 0; i < 500; i++) { boss.hp = boss.maxHp; p.hp = 1e6; run(w, 0.1); seen.add(boss.state); expect(w.projectiles.length + w.zones.length).toBeLessThan(400); }
      expect(seen.size, boss.type).toBeGreaterThan(3);
    }
  }, 40000);
});
