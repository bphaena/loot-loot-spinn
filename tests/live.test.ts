// The live games: DUMPSTER DIVE, THE GETAWAY and RAT RACE.
import { describe, expect, it } from 'vitest';
import { BONUS, DUMPSTER, GETAWAY, LIVE_GAMES, RATS, type LiveKind } from '../src/data/machines';
import { diveMult, driveMult, newDive, newDrive, newRace, stepRace, throwCheese } from '../src/sim/liveGames';
import { machineAction } from '../src/sim/machines';
import { Rng } from '../src/sim/rng';
import { createWorld, enterFloor } from '../src/sim/sim';
import type { Machine, Show, World } from '../src/sim/types';
import { atMachine, run } from './kit';

type K = ReturnType<typeof atMachine>;
const op = (k: K, o: string, n = 0) => machineAction(k.w, k.p, k.prop, o, n);
function begin<T extends LiveKind>(kind: T, seed = 1): { k: K; s: Extract<Show, { kind: T }> } {
  const k = atMachine(kind, seed); op(k, 'spin');
  return { k, s: k.m.show as Extract<Show, { kind: T }> };
}

describe('DUMPSTER DIVE', () => {
  it('waits for you, pays what the ladder says, and F takes the money', () => {
    const { k, s } = begin('dumpster'), before = k.p.chips;
    s.bags = s.bags.map((_, i) => (i < 6 ? 'coon' : 'clean'));
    run(k.w, 5); expect(k.m.phase).toBe('spin');
    op(k, 'dig', 10); op(k, 'dig', 10); op(k, 'dig', 11); expect(s.open).toEqual([10, 11]);
    op(k, 'skip'); run(k.w, 0.05);
    expect(k.m.phase).toBe('result'); expect(k.p.chips - before).toBe(Math.round(50 * diveMult(2, 6)));
  });
  it('a raccoon takes everything, the charm too', () => {
    const { k, s } = begin('dumpster'), before = k.p.chips;
    s.bags = s.bags.map((_, i) => (i === 0 ? 'coon' : i === 1 ? 'charm' : 'clean'));
    op(k, 'dig', 1); expect(s.charm).toBe(true); op(k, 'dig', 0); op(k, 'dig', 5); run(k.w, 1);
    expect(k.m.phase).toBe('result'); expect(k.p.chips).toBe(before); expect(k.p.picks.length).toBe(0);
  });
  it('you cannot walk out of a dive, and every wider risk pays more per bag', () => {
    const { k } = begin('dumpster'); run(k.w, 0.1, () => ({ actions: [{ type: 'closeMenu' }] })); expect(k.p.menu).not.toBeNull();
    for (let n = 1; n < 5; n++) expect(diveMult(n, DUMPSTER.risks[2].coons)).toBeGreaterThan(diveMult(n, DUMPSTER.risks[0].coons));
  });
  it('wherever you stop, the house keeps about the same edge; a golden dive starts safe', () => {
    const rng = new Rng(4), N = 20000;
    for (const risk of [0, 1, 2]) for (const digs of [1, 3]) {
      let back = 0;
      for (let i = 0; i < N; i++) { const s = newDive(rng, risk, 0, false); if (s.bags.slice(0, digs).every((b) => b !== 'coon')) back += diveMult(digs, s.coons); }
      expect(back / N).toBeGreaterThan(DUMPSTER.edge - 0.08); expect(back / N).toBeLessThan(DUMPSTER.edge + 0.08);
    }
    for (let seed = 1; seed < 40; seed++) {
      const k = atMachine('dumpster', seed); k.m.risk = 2; k.m.free = 1; k.m.hot = 1; k.m.put = 600; op(k, 'spin'); op(k, 'dig', 3);
      const s = k.m.show; if (s?.kind !== 'dumpster') throw new Error('no show');
      expect(s.hit).toBe(-1); expect(s.bags.filter((b) => b === 'coon').length).toBe(DUMPSTER.risks[2].coons);
    }
  });
});

describe('THE GETAWAY', () => {
  it('bailing pays what the sign says; staying in the car pays nothing', () => {
    const { k, s } = begin('getaway'), before = k.p.chips;
    s.crash = 10; k.m.busy = k.m.busyMax = GETAWAY.intro + Math.log(10) / GETAWAY.climb;
    op(k, 'skip'); expect(s.bail).toBe(0); // still turning the key
    run(k.w, 5); op(k, 'skip'); run(k.w, 0.05);
    expect(s.bail).toBeCloseTo(driveMult(5), 1); expect(k.p.chips - before).toBe(Math.round(50 * s.bail));
    const b = begin('getaway', 2), c = b.k.p.chips; b.s.crash = 1.3; b.k.m.busy = b.k.m.busyMax = 2; run(b.k.w, 3);
    expect(b.k.m.phase).toBe('result'); expect(b.k.p.chips).toBe(c);
  });
  it('a charm at x15, and driving all the way to the end cashes you out', () => {
    const { k, s } = begin('getaway'); s.crash = GETAWAY.cap; k.m.busy = k.m.busyMax = GETAWAY.intro + Math.log(GETAWAY.cap) / GETAWAY.climb; run(k.w, 20);
    expect(s.bail).toBe(GETAWAY.cap); expect(k.p.picks.length).toBe(2); // a charm and a gun
  });
  it('no plan beats the house: whenever you bail it pays back less than you put in', () => {
    const rng = new Rng(9), N = 60000, runs = Array.from({ length: N }, () => newDrive(rng, 0, false).crash);
    for (const at of [1.01, 1.25, 1.5, 2, 5, 15]) { const back = (runs.filter((c) => c >= at).length / N) * at; expect(back, `x${at}`).toBeLessThan(0.9); expect(back, `x${at}`).toBeGreaterThan(0.6); }
    for (let i = 0; i < 500; i++) expect(newDrive(rng, 0, true).crash).toBeGreaterThanOrEqual(GETAWAY.goldenTo);
  });
});

describe('RAT RACE', () => {
  /** How often rat `i` wins when you back it, with or without a well thrown cheese. */
  const wins = (i: number, cheese: boolean, N = 900): number => {
    const rng = new Rng(7 + i), w = { events: [] } as unknown as World; let n = 0;
    for (let q = 0; q < N; q++) {
      const s = newRace(i, false), m = { show: s, busy: 1, busyMax: 1 } as Machine, r = s.rats[i];
      while (s.winner < 0) { stepRace(w, m, s, 1 / 30, rng); if (cheese && ((r.sniff > 0 && r.sniff < 0.5) || r.x > 0.85)) throwCheese(w, m); }
      if (s.winner === i) n++;
    }
    return n / N;
  };
  it('a good cheese throw matters, the favourite is the favourite, and the house still keeps an edge', () => {
    const none = RATS.field.map((_, i) => wins(i, false)), one = RATS.field.map((_, i) => wins(i, true));
    RATS.field.forEach((f, i) => { if (i < 4) expect(one[i], f.name).toBeGreaterThan(none[i] + 0.04); expect(one[i] * f.pays, f.name).toBeLessThan(1); expect(one[i] * f.pays, f.name).toBeGreaterThan(0.5); if (i) expect(none[i]).toBeLessThan(none[i - 1]); });
  });
  it('one cheese, it ends a sniff, and backing the winner pays its price', () => {
    const { k, s } = begin('rats'), r = s.rats[s.pick]; run(k.w, 0.5); r.sniff = 0.7; op(k, 'cheese'); expect(r.sniff).toBe(0); expect(s.cheese).toBe(0);
    r.sniff = 0.7; op(k, 'cheese'); expect(r.sniff).toBe(0.7); // all out
    const before = k.p.chips; r.sniff = 0; r.x = 0.999; r.zoom = 0.1; run(k.w, 2);
    expect(s.winner).toBe(s.pick); expect(k.p.chips - before).toBe(Math.round(50 * RATS.field[s.pick].pays));
  });
  it('GARY brings a charm', () => {
    const k = atMachine('rats'); op(k, 'sel', RATS.charmRat); op(k, 'spin'); const s = k.m.show; if (s?.kind !== 'rats') throw new Error('no show');
    s.rats[RATS.charmRat].x = 0.9999; s.rats[RATS.charmRat].zoom = 0.1; run(k.w, 2); expect(k.p.picks.length).toBe(1);
  });
});

describe('where they are', () => {
  it('every fight floor has one, and floors 1 to 3 show you all three', () => {
    for (let seed = 1; seed <= 6; seed++) { const w = createWorld(seed), seen = new Set<string>(); for (const i of [0, 1, 2]) { if (i) enterFloor(w, i); const n = w.floor.props.filter((q) => q.machine && (LIVE_GAMES as string[]).includes(q.machine.kind)); expect(n.length, `seed ${seed} floor ${i + 1}`).toBe(1); seen.add(n[0].machine!.kind); } expect(seen.size).toBe(3); }
  });
  it('a golden round pays on your average bet, so small bets cannot buy a huge free one', () => {
    const k = atMachine('getaway'); k.m.put = 50 * BONUS.getaway.need; k.m.free = 1; k.m.hot = 1; k.m.bet = 2; const before = k.p.chips; op(k, 'spin');
    run(k.w, 1.5); op(k, 'skip'); run(k.w, 0.05); expect(k.p.chips - before).toBeLessThan(50 * 1.5); expect(k.p.chips).toBeGreaterThan(before);
  });
});
