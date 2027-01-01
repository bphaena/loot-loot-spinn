// The slot machines: every one plays fair by its own rules, and none can break a run.
import { describe, expect, it } from 'vitest';
import { BONUS, DOUBLE, MACHINE_IDS, MACHINES, PLINKO, POTS, SEVENS, WHEEL, type MachineKind, type PotId } from '../src/data/machines';
import { hurtEnemy } from '../src/sim/core';
import { gunPower } from '../src/sim/gear';
import { bestHold, machineAction, machinePrice, sevensLines } from '../src/sim/machines';
import { atMachine, run } from './kit';

const pull = (k: ReturnType<typeof atMachine>, ops: [string, number?][] = [['spin']]) => { for (const [op, n] of ops) machineAction(k.w, k.p, k.prop, op, n); };
/** Skip to the end. The live games have no skip: turn the key and bail, or dig once and climb out. */
const finish = (k: ReturnType<typeof atMachine>) => { for (let i = 0; i < 90 && k.m.phase === 'spin'; i++) { pull(k, [['skip']]); run(k.w, 0.02); } };
const settle = (k: ReturnType<typeof atMachine>) => { run(k.w, 25); k.p.picks.length = 0; };

describe('every slot machine', () => {
  for (const kind of MACHINE_IDS) it(`${MACHINES[kind].name}: takes the money, puts on a show, finishes, and can be skipped`, () => {
    const k = atMachine(kind, 11), before = k.p.chips, cost = machinePrice(k.w, k.p, k.m), free = k.m.free > 0;
    pull(k);
    expect(k.m.phase).toBe('spin');
    expect(k.m.show?.kind).toBe(kind);
    expect(before - k.p.chips).toBe(free ? 0 : cost);
    finish(k);
    expect(['result', 'offer']).toContain(k.m.phase);
  });
  it('says no when you cannot pay, and takes nothing', () => {
    for (const kind of MACHINE_IDS) { const k = atMachine(kind); k.m.free = 0; k.p.chips = 3; pull(k); expect(k.p.chips).toBe(3); expect(k.m.phase).toBe('idle'); }
  });
  it('costs the same on the tenth spin as on the first, so you can sit there as long as you like', () => {
    const k = atMachine('gunsmith'), a = machinePrice(k.w, k.p, k.m);
    for (let i = 0; i < 9; i++) { k.p.chips = 1e6; k.m.free = 0; pull(k); settle(k); pull(k, [['leave']]); }
    k.m.free = 0;
    expect(machinePrice(k.w, k.p, k.m)).toBe(a);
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
  it('never goes cold for longer than it promises', () => {
    const k = atMachine('sevens', 9); let dry = 0;
    for (let i = 0; i < 400; i++) { k.m.free = 0; k.p.chips = 1e6; pull(k); const s = k.m.show; pull(k, [['skip']]); run(k.w, 0.02); dry = s?.kind === 'sevens' && s.win ? 0 : dry + 1; expect(dry).toBeLessThanOrEqual(SEVENS.maxDry); k.p.picks.length = 0; }
  });
});

describe('what keeps you spinning', () => {
  const quick = (k: ReturnType<typeof atMachine>) => { pull(k); finish(k); if (k.m.phase === 'offer') pull(k, [['leave']]); };
  for (const kind of MACHINE_IDS) it(`${MACHINES[kind].name}: every paid spin lights a bulb, and a full row means golden spins`, () => {
    const k = atMachine(kind, 21); k.m.free = 0; let ready = false;
    for (let i = 0; i < 300 && !ready; i++) {
      k.p.chips = 1e6; k.p.hp = k.p.maxHp; k.p.charms = {}; k.p.picks.length = 0; k.w.enemies.length = 0; k.p.menu = { kind: 'machine', propId: k.prop.id }; k.w.events.length = 0;
      const heat = k.m.heat, free = k.m.free > 0; pull(k); if (!free) expect(k.m.heat).toBe(heat + 1);
      finish(k); if (k.m.phase === 'offer') pull(k, [['leave']]);
      ready = k.m.hot > 0;
    }
    expect(k.m.hot).toBe(BONUS[kind].spins); expect(k.m.free).toBeGreaterThanOrEqual(BONUS[kind].spins);
    k.p.picks.length = 0; k.p.menu = { kind: 'machine', propId: k.prop.id }; const chips = k.p.chips; pull(k);
    expect(k.m.golden).toBe(true); expect(k.p.chips).toBe(chips);
    const s = k.m.show!;
    if (s.kind === 'plinko') expect(s.delta).toBeGreaterThan(0);
    if (s.kind === 'bells') expect(s.outcome).not.toBe('lose');
    if (s.kind === 'wheel') expect(['tax', 'mob', 'skull']).not.toContain(s.id);
  });
  it('the three pots grow with every spin and always drop before they reach their limit', () => {
    const k = atMachine('sevens', 3), drops: Record<string, number> = {}; k.m.bet = 2;
    for (let i = 0; i < 2500; i++) {
      k.p.chips = 1e6; k.p.charms = {}; k.p.picks.length = 0; k.w.pickups.length = 0; k.w.events.length = 0; k.p.menu = { kind: 'machine', propId: k.prop.id };
      quick(k);
      for (const e of k.w.events) if (e.type === 'pot') drops[e.id] = (drops[e.id] ?? 0) + 1;
      for (const id of Object.keys(POTS) as PotId[]) { expect(k.w.pots[id].v).toBeLessThan(POTS[id].cap + 60); expect(k.w.pots[id].hit).toBeLessThanOrEqual(POTS[id].cap); }
    }
    expect(drops.mini).toBeGreaterThan(drops.major); expect(drops.major).toBeGreaterThan(drops.grand); expect(drops.grand).toBeGreaterThan(5);
  });
  it('DOUBLE OR NOTHING is a fair coin: win and it doubles, lose and it is gone', () => {
    const k = atMachine('sevens', 8); let won = 0, n = 0;
    for (let i = 0; i < 1200; i++) {
      k.p.chips = 1000; k.m.phase = 'result'; k.m.stake = 100; k.m.doubled = 0;
      pull(k, [['double', i % 2]]); expect(k.m.show?.kind).toBe('double'); pull(k, [['skip']]); run(k.w, 0.02);
      n++; if (k.p.chips === 1100) { won++; expect(k.m.stake).toBe(200); } else { expect(k.p.chips).toBe(900); expect(k.m.stake).toBe(0); }
    }
    expect(won / n).toBeGreaterThan(0.45); expect(won / n).toBeLessThan(0.55);
    k.m.stake = 100; k.m.doubled = DOUBLE.max; const c = k.p.chips; pull(k, [['double', 0]]); expect(k.p.chips).toBe(c); // the dealer goes home
  });
  it('LUCKY 7s: five lines, wilds stand in for anything, and holding respins only one reel', () => {
    expect(sevensLines(['bell', 'seven', 'shoe', 'cherry', 'seven', 'bell', 'shoe', 'wild', 'bell'])).toEqual([{ line: 0, sym: 'seven' }]);
    expect(sevensLines(['bell', 'x', 'y', 'q', 'wild', 'z', 'a', 'b', 'bell']).map((l) => l.line)).toEqual([3]);
    expect(bestHold(['bell', 'seven', 'shoe', 'cherry', 'seven', 'bell', 'shoe', 'clover', 'cherry'])).toBe(2);
    const k = atMachine('sevens', 5); let held = 0;
    for (let i = 0; i < 200 && held < 10; i++) {
      k.m.free = 0; k.m.hot = 0; k.m.heat = 0; k.p.picks.length = 0; k.p.chips = 1e6; quick(k);
      if (!k.m.canHold) continue;
      const a = k.m.show, reel = k.m.holdReel; if (a?.kind !== 'sevens') throw new Error('no show');
      const before = a.grid.slice(); k.p.picks.length = 0; pull(k, [['hold']]); const b = k.m.show; if (b?.kind !== 'sevens') throw new Error('no show');
      for (let c = 0; c < 3; c++) if (c !== reel) expect(b.grid.slice(c * 3, c * 3 + 3)).toEqual(before.slice(c * 3, c * 3 + 3));
      held++; pull(k, [['skip']]); run(k.w, 0.02);
    }
    expect(held).toBe(10);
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
        if (b) { seen = true; k.p.menu = null; run(k.w, 3); b.hp = 1; hurtEnemy(k.w, b, 1e9, k.p); for (let n = 0; n < 60 && !b.dead; n++) { run(k.w, 0.5); k.p.hp = k.p.maxHp; b.hp = 1; hurtEnemy(k.w, b, 1e9, k.p); } expect(b.dead).toBe(true); expect(k.w.pickups.filter((q) => q.kind === 'prize').length).toBeGreaterThanOrEqual(2); }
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
