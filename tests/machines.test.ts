// The slot machines: every one plays fair by its own rules, and none can break a run.
import { describe, expect, it } from 'vitest';
import { MACHINE_IDS, MACHINES, PLINKO, WHEEL, type MachineKind } from '../src/data/machines';
import { hurtEnemy } from '../src/sim/core';
import { gunPower } from '../src/sim/gear';
import { machineAction, machinePrice } from '../src/sim/machines';
import { atMachine, run } from './kit';

const pull = (k: ReturnType<typeof atMachine>, ops: [string, number?][] = [['spin']]) => { for (const [op, n] of ops) machineAction(k.w, k.p, k.prop, op, n); };
const settle = (k: ReturnType<typeof atMachine>) => { run(k.w, 25); k.p.picks.length = 0; };

describe('every slot machine', () => {
  for (const kind of MACHINE_IDS) it(`${MACHINES[kind].name}: takes the money, puts on a show, finishes, and can be skipped`, () => {
    const k = atMachine(kind, 11), before = k.p.chips, cost = machinePrice(k.w, k.p, k.m), free = k.m.free > 0;
    pull(k);
    expect(k.m.phase).toBe('spin');
    expect(k.m.show?.kind).toBe(kind);
    expect(before - k.p.chips).toBe(free ? 0 : cost);
    pull(k, [['skip']]);
    run(k.w, 0.05);
    expect(['result', 'offer']).toContain(k.m.phase);
  });
  it('says no when you cannot pay, and takes nothing', () => {
    for (const kind of MACHINE_IDS) { const k = atMachine(kind); k.m.free = 0; k.p.chips = 3; pull(k); expect(k.p.chips).toBe(3); expect(k.m.phase).toBe('idle'); }
  });
  it('gets greedier the more you play it, so you go and find another one', () => {
    const k = atMachine('gunsmith'), a = machinePrice(k.w, k.p, k.m);
    pull(k); settle(k); pull(k, [['leave']]);
    expect(machinePrice(k.w, k.p, k.m)).toBeGreaterThan(a);
  });
  it('nobody can hurt you while you play', () => {
    const k = atMachine('vault'); const t = k.w.time, hp = k.p.hp;
    pull(k); run(k.w, 3);
    expect(k.p.hp).toBe(hp); expect(k.w.frozen).toBe(true); expect(k.w.time).toBeGreaterThanOrEqual(t);
  });
  it('chips alone never make you rich: over many spins the house keeps an edge', () => {
    for (const kind of ['sevens', 'buffet', 'vault'] as MachineKind[]) {
      let paid = 0, won = 0;
      const k = atMachine(kind, 5, 2);
      for (let i = 0; i < 1500; i++) { k.m.free = 0; k.m.paidSpins = 0; k.p.chips = 1e6; const c = k.p.chips; k.p.charms = {}; pull(k); paid += c - k.p.chips; pull(k, [['skip']]); run(k.w, 0.02); won += k.m.won; k.p.picks.length = 0; k.w.pickups.length = 0; k.w.events.length = 0; }
      expect(won / paid, kind).toBeLessThan(1);
      expect(won / paid, kind).toBeGreaterThan(0.1);
    }
  });
});

describe('LUCKY 7s', () => {
  it('the first spin of a run is always a charm, and you choose one of three', () => {
    for (const seed of [1, 2, 3, 4]) { const k = atMachine('sevens', seed); pull(k); run(k.w, 3); expect(k.p.picks.length).toBe(1); expect(k.p.picks[0].options.length).toBe(3); }
  });
  it('never loses three times in a row', () => {
    const k = atMachine('sevens', 9); let dry = 0;
    for (let i = 0; i < 400; i++) { k.m.free = 0; k.p.chips = 1e6; pull(k); const s = k.m.show; pull(k, [['skip']]); run(k.w, 0.02); dry = s?.kind === 'sevens' && s.win ? 0 : dry + 1; expect(dry).toBeLessThanOrEqual(2); k.p.picks.length = 0; }
  });
});

describe('THE GUNSMITH', () => {
  it('locked parts stay, each lock costs more, and a bad spin can be left on the counter', () => {
    const k = atMachine('gunsmith', 4), gun = k.p.weapon, barrel = { ...gun.parts[0]! }, a = machinePrice(k.w, k.p, k.m);
    pull(k, [['lock', 0]]);
    expect(machinePrice(k.w, k.p, k.m)).toBeGreaterThan(a * 1.4);
    pull(k); run(k.w, 5);
    expect(k.m.phase).toBe('offer');
    const s = k.m.show; if (s?.kind !== 'gunsmith') throw new Error('no show');
    expect(s.parts[0]!.id).toBe(barrel.id);
    expect(s.parts[0]!.rarity).toBe(barrel.rarity + (s.feature ? 1 : 0)); // a FEATURE lifts locked parts too
    const power = gunPower(gun);
    pull(k, [['leave']]);
    expect(gunPower(k.p.weapon)).toBe(power);
  });
  it('taking the result puts the new parts on your gun', () => {
    const k = atMachine('gunsmith', 4); pull(k); run(k.w, 5);
    const s = k.m.show; if (s?.kind !== 'gunsmith') throw new Error('no show');
    const want = s.parts.map((q) => q?.id);
    pull(k, [['keep']]);
    expect(k.p.weapon.parts.map((q) => q?.id)).toEqual(want);
  });
});

describe('CHIP DROP', () => {
  it('TOURIST never goes down; DEGENERATE can go either way by a lot', () => {
    expect(Math.min(...PLINKO.risks[0].slots)).toBeGreaterThanOrEqual(0);
    expect(Math.min(...PLINKO.risks[2].slots)).toBeLessThan(0);
    expect(Math.max(...PLINKO.risks[2].slots)).toBeGreaterThan(Math.max(...PLINKO.risks[0].slots));
  });
  it('only touches the part you chose', () => {
    const k = atMachine('plinko', 8), before = k.p.weapon.parts.map((q) => q && { ...q });
    pull(k, [['sel', 2], ['spin']]); run(k.w, 6);
    k.p.weapon.parts.forEach((q, i) => { if (i !== 2) expect(q).toEqual(before[i]); });
  });
});

describe('the ones that bite back', () => {
  it("666 on HELL'S BELLS lets the super boss out, and beating him pays", () => {
    let seen = false;
    for (let seed = 1; seed < 60 && !seen; seed++) {
      const k = atMachine('bells', seed, 1);
      for (let i = 0; i < 30 && !seen; i++) {
        k.p.chips = 1e6; pull(k); pull(k, [['skip']]); run(k.w, 0.05); k.p.picks.length = 0;
        const b = k.w.enemies.find((e) => e.type === 'bandit');
        if (b) { seen = true; k.p.menu = null; run(k.w, 3); hurtEnemy(k.w, b, 1e9, k.p); for (let n = 0; n < 60 && !b.dead; n++) { run(k.w, 0.5); k.p.hp = k.p.maxHp; hurtEnemy(k.w, b, 1e9, k.p); } expect(b.dead).toBe(true); expect(k.w.pickups.filter((q) => q.kind === 'prize').length).toBeGreaterThanOrEqual(2); }
        else k.w.enemies.length = 0;
      }
    }
    expect(seen).toBe(true);
  });
  it('the free first spin of the wheel never lands on the skull', () => {
    expect(WHEEL.slices).toContain('skull');
    for (let seed = 1; seed < 120; seed++) { const k = atMachine('wheel', seed); pull(k); const s = k.m.show; expect(s?.kind === 'wheel' && s.id).not.toBe('skull'); }
  });
  it('blood money: it costs health, not chips, and never your last drop', () => {
    const k = atMachine('bells', 3, 1), c = k.p.chips; pull(k, [['wager', 1], ['spin']]);
    expect(k.p.chips).toBe(c); expect(k.p.hp).toBeLessThan(k.p.maxHp);
    const d = atMachine('bells', 3, 1); d.p.hp = 4; pull(d, [['wager', 1], ['spin']]); expect(d.p.hp).toBe(4); expect(d.m.phase).toBe('idle');
  });
});
