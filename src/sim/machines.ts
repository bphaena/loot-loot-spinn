// The rules of every slot machine (D7, D19, D22, D25, D26). When you pull the lever the whole result is worked
// out at once and stored as a "show" for the screen to act out; the prizes arrive when the show ends.
// Odds and prices: src/data/machines.ts.

import { econ, price } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { BELLS, BONUS, BUFFET, DOUBLE, GETAWAY, GUNSMITH, MACHINES, PLINKO, POTS, RATS, SEVENS, TURBO, VAULT, WHEEL, type PotId } from '../data/machines';
import { CORE_PARTS, GEAR_TUNING, PARTS } from '../data/weapons';
import { charmStats, charmTier, gunStats, refreshPlayer } from './charms';
import { blocked, bossPick, charmPick, dist, healPlayer, hint, newId, rngOf, say } from './core';
import { spawnEnemy } from './ai';
import { dig, liveSkip, newDive, newDrive, newRace, stepRace, throwCheese } from './liveGames';
import { refreshGear, rollGear, rollPart, rollTier } from './gear';
import { inBossRoom, isSafeTile, sideRoomAt, tileAtWorld } from './map';
import type { Rng } from './rng';
import type { Machine, Part, Pick, Player, Prop, Show, VaultCell, World } from './types';

// ------------------------------------------------------------------ prices

export function machinePrice(w: World, p: Player, m: Machine): number {
  const def = MACHINES[m.kind];
  let base = def.bets[m.bet];
  if (m.kind === 'gunsmith') base *= Math.pow(GUNSMITH.lockCostMult, p.weapon.locks.filter(Boolean).length);
  if (w.floor.rule === 'prices') base *= 1.6;
  return price(base * charmStats(p).price, w.floorIndex);
}
export const holdPrice = (w: World, p: Player, m: Machine): number => price(MACHINES.sevens.bets[m.bet] * SEVENS.holdPrice * charmStats(p).price, w.floorIndex);

/** Better luck: clovers, and chips you have thrown into this machine (D19). */
const luckOf = (w: World, p: Player, m: Machine): number => charmStats(p).luck + Math.min(1.5, m.fed / (200 * econ(w.floorIndex)));

/** Every pot keeps its limit; the number it really drops at is drawn in secret when it refills. */
export function newPots(rng: Rng): World['pots'] {
  return Object.fromEntries((Object.keys(POTS) as PotId[]).map((id) => [id, { v: POTS[id].start, hit: rng.range(POTS[id].start + (POTS[id].cap - POTS[id].start) * 0.15, POTS[id].cap) }]));
}
/** Every chip you put in feeds the pots. The smallest one that is full drops when this spin ends. */
function feedPots(w: World, m: Machine, cost: number): void {
  const base = (cost / price(1000, w.floorIndex)) * 1000; // in floor-1 money
  for (const id of Object.keys(POTS) as PotId[]) {
    const pot = w.pots[id];
    pot.v += base * POTS[id].feed;
    if (pot.v >= pot.hit && !m.pot) m.pot = id;
  }
}
function dropPot(w: World, p: Player, m: Machine): void {
  const id = m.pot as PotId, rng = rngOf(w), chips = Math.round(Math.min(w.pots[id].v, POTS[id].cap) * econ(w.floorIndex));
  m.pot = ''; w.pots[id] = newPots(rng)[id];
  win(w, p, m, chips); m.stake = 0;
  if (id === 'mini') healPlayer(p, p.maxHp * 0.25);
  else if (id === 'major') p.picks.push(charmPick(w, 'MAJOR POT: PICK A CHARM', charmTier(rng, w.floorIndex, 1.2)));
  else { feature(w, p); healPlayer(p, p.maxHp); p.picks.push(bossPick(w, 2.4, 'THE GRAND POT')); w.stats.jackpots++; }
  m.good = 3; m.msg = `THE ${POTS[id].name} POT!  ${chips} CHIPS`;
  w.events.push({ type: 'pot', id, chips });
}

function pay(w: World, p: Player, m: Machine, cost: number): boolean {
  m.golden = false;
  if (m.free > 0) { m.free--; m.paid = 0; if (m.hot > 0) { m.hot--; m.golden = true; } return true; }
  if (rngOf(w).chance(charmStats(p).free)) { m.paid = 0; w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: 'ON THE HOUSE!', color: 0x9aff6a }); return true; }
  if (p.chips < cost) { w.events.push({ type: 'sound', name: 'deny' }); return false; }
  p.chips -= cost; m.paid = cost; m.paidSpins++; m.heat++; m.put += cost;
  feedPots(w, m, cost);
  return true;
}

function start(w: World, p: Player, prop: Prop, show: Show, seconds: number): void {
  const m = prop.machine!;
  m.show = show; m.busy = m.busyMax = seconds; m.phase = 'spin'; m.by = p.id; m.spins++; m.won = 0; m.msg = ''; m.good = 0; m.canHold = false; m.stake = 0; m.doubled = 0;
  w.stats.spins++;
  w.events.push({ type: 'spinStart', propId: prop.id });
}
function lost(w: World, p: Player, m: Machine): void { m.dry++; p.losses++; w.stats.losses++; }
function win(w: World, p: Player, m: Machine, chips: number): void {
  chips = Math.round(chips);
  p.chips += chips; m.won += chips;
  w.stats.chipsEarned += chips;
  w.stats.biggestWin = Math.max(w.stats.biggestWin, chips);
}

// ------------------------------------------------------------------ what each button does

export function machineAction(w: World, p: Player, prop: Prop, op: string, n = 0): void {
  const m = prop.machine!;
  const rng = rngOf(w);
  const deny = () => w.events.push({ type: 'sound', name: 'deny' });
  if (m.phase === 'spin' && (m.show?.kind === 'dumpster' || m.show?.kind === 'getaway' || m.show?.kind === 'rats')) {
    // the live games listen while they run. F means: take the money
    if (op === 'dig') dig(w, m, n); else if (op === 'cheese') throwCheese(w, m); else if (op === 'skip') liveSkip(w, m, rng);
    return;
  }
  if (op === 'skip') { if (m.phase === 'spin') m.busy = Math.min(m.busy, 0.01); return; }
  if (m.phase === 'spin') return;
  if (op === 'bet') { m.bet = Math.max(0, Math.min(MACHINES[m.kind].bets.length - 1, m.bet + n)); m.canHold = false; w.events.push({ type: 'sound', name: 'lock' }); return; }
  if (op === 'wager') { m.wager = (['chips', 'blood', 'gun'] as const)[n]; w.events.push({ type: 'sound', name: 'lock' }); return; }
  if (op === 'risk') { m.risk = Math.max(0, Math.min(2, n)); w.events.push({ type: 'sound', name: 'lock' }); return; }
  if (op === 'sel' && m.kind === 'rats') { if (RATS.field[n]) { m.sel = n; w.events.push({ type: 'sound', name: 'lock' }); } return; }
  if (op === 'sel') { if (p.weapon.parts[n]) { m.sel = n; w.events.push({ type: 'sound', name: 'lock' }); } return; }
  if (op === 'lock') {
    if (m.phase === 'offer' || !p.weapon.parts[n]) return;
    p.weapon.locks[n] = !p.weapon.locks[n];
    w.events.push({ type: 'sound', name: 'lock' });
    return;
  }
  if (m.kind === 'gunsmith' && m.phase === 'offer') {
    // the new parts are on the table: take them, or keep what you had. Spinning again leaves them.
    if (op === 'keep') { takeOffer(w, p, m); return; }
    if (op === 'leave' || op === 'spin') {
      m.phase = 'idle'; m.show = null; m.msg = 'Left it on the counter.';
      if (op === 'leave') { w.events.push({ type: 'sound', name: 'menu' }); return; }
    }
  }
  if (op === 'hold') {
    if (m.kind !== 'sevens' || !m.canHold || m.show?.kind !== 'sevens') return;
    const cost = holdPrice(w, p, m);
    if (p.chips < cost) return void deny();
    p.chips -= cost; feedPots(w, m, cost);
    const grid = m.show.grid.slice(), c = m.holdReel;
    for (let r = 0; r < 3; r++) grid[c * 3 + r] = sevensCell(rng);
    startSevens(w, p, prop, grid, c);
    m.paid = cost; m.golden = false;
    return;
  }
  if (op === 'double') {
    // red or black: a fair card for twice what you just won
    if (m.stake <= 0 || m.doubled >= DOUBLE.max) return;
    const card = rng.chance(0.5) ? 1 : 0;
    m.show = { kind: 'double', card, pick: n ? 1 : 0, stake: m.stake, won: card === (n ? 1 : 0) };
    m.busy = m.busyMax = DOUBLE.time; m.phase = 'spin'; m.by = p.id; m.msg = ''; m.canHold = false; m.paid = 0; m.golden = false;
    w.events.push({ type: 'spinStart', propId: prop.id });
    return;
  }
  if (op !== 'spin') return;
  m.fast = n === 1;
  spin(w, p, prop, rng);
}

function spin(w: World, p: Player, prop: Prop, rng: Rng): void {
  const m = prop.machine!, luck = luckOf(w, p, m), i = w.floorIndex;
  const cost = machinePrice(w, p, m);
  switch (m.kind) {
    case 'sevens': {
      if (!pay(w, p, m, cost)) return;
      let grid = sevensGrid(rng);
      // clovers now and then deal you a second hand, and it never stays cold for long
      if ((!sevensLines(grid).length && rng.chance(Math.min(0.5, luck * 0.12))) || m.golden) { const g2 = sevensGrid(rng); if (sevensLines(g2).length > sevensLines(grid).length) grid = g2; }
      if (m.dry >= SEVENS.maxDry) while (!sevensLines(grid).length) grid = sevensGrid(rng);
      if (w.floorIndex === 0 && w.stats.spins === 0) { do { grid = sevensGrid(rng); for (let c = 0; c < 3; c++) grid[c * 3 + 1] = 'clover'; } while (sevensLines(grid).length !== 1); } // the very first spin of a run is always a charm: that is what the machines are for
      startSevens(w, p, prop, grid, -1);
      return;
    }
    case 'gunsmith': {
      if (!pay(w, p, m, cost)) return;
      const g = p.weapon, locks = g.locks.filter(Boolean).length;
      const bonus = luck + (locks === 0 ? GUNSMITH.noLockBonus : 0) + (m.golden ? GUNSMITH.goldenBonus : 0);
      const feature = rng.chance((GUNSMITH.featureChance + (locks === 0 ? GUNSMITH.featureNoLock : 0)) * Math.pow(0.85, g.featureLevel));
      const parts: (Part | null)[] = g.parts.map((cur, s) => {
        if (g.locks[s] && cur) return { ...cur };
        // never more than one step below what is there now: a bad spin wastes money, not the whole gun
        const r = Math.max((cur?.rarity ?? 0) - 1, rollTier(rng, i, bonus));
        return rollPart(rng, s, r, cur?.id);
      });
      if (feature) {
        for (const q of parts) if (q) q.rarity = Math.min(8, q.rarity + (q.rarity < 7 ? 1 : 0));
        if (parts.length < CORE_PARTS + 2) parts.push(rollPart(rng, parts.length, rollTier(rng, i, bonus + 1)));
      }
      start(w, p, prop, { kind: 'gunsmith', parts, feature, before: g.parts.map((q) => (q ? { ...q } : null)), rarity: g.rarity }, GUNSMITH.spinTime + (feature ? 1.4 : 0));
      return;
    }
    case 'buffet': {
      if (!pay(w, p, m, cost)) return;
      const show = buffetSpin(rng, luck, m.golden);
      const secs = show.spins.reduce((t, s) => t + BUFFET.firstTime + s.steps.length * BUFFET.stepTime + 0.35, 0.3);
      let at = 0;
      for (const s of show.spins) { s.at = at; at += BUFFET.firstTime + s.steps.length * BUFFET.stepTime + 0.35; }
      start(w, p, prop, show, secs);
      return;
    }
    case 'bells': {
      let boost = 0;
      if (m.wager === 'blood') {
        const cut = Math.floor(p.hp * BELLS.bloodShare);
        if (p.hp - cut < 5) return void w.events.push({ type: 'sound', name: 'deny' });
        p.hp -= cut; m.paid = 0; p.hurtT = 0.25;
        w.events.push({ type: 'sound', name: 'hurt' });
      } else if (m.wager === 'gun') {
        if (!p.stash) return void w.events.push({ type: 'sound', name: 'deny' });
        boost = 0.5 + p.stash.rarity * 0.35; // all or nothing: the better the gun, the better the odds
        p.stash = null; m.paid = 0;
      } else if (!pay(w, p, m, cost)) return;
      const outcome = rng.weighted(BELLS.outcomes, (o) => (o.id === 'lose' ? (m.golden ? 0 : o.w / (1 + boost + luck * 0.3)) : o.id === 'halo' ? o.w * (1 + boost) : o.id === 'six' && (m.spins === 0 || m.golden || w.floor.coaster || banditAbout(w)) ? 0 : o.w)).id;
      const sym = ['horns', 'halo', 'soul', 'fire', 'six'];
      const reels = outcome === 'lose' ? shuffle(rng, sym).slice(0, 3) : [outcome, outcome, outcome];
      if (outcome === 'lose' && rng.chance(0.5)) reels.splice(0, 3, 'six', 'six', rng.pick(['horns', 'soul', 'fire'])); // he likes to scare you
      start(w, p, prop, { kind: 'bells', reels, outcome }, BELLS.spinTime);
      return;
    }
    case 'plinko': {
      if (!p.weapon.parts[m.sel]) m.sel = 0;
      const cur = p.weapon.parts[m.sel]!;
      if (!pay(w, p, m, cost)) return;
      const path: number[] = Array.from({ length: PLINKO.rows }, () => (rng.chance(0.5) ? 1 : 0));
      const slot = path.reduce((a, b) => a + b, 0);
      const delta = m.golden ? Math.max(0, PLINKO.risks[m.risk].slots[slot]) + 1 : PLINKO.risks[m.risk].slots[slot];
      const after: Part = { id: cur.id, rarity: Math.max(0, Math.min(8, cur.rarity + delta)) };
      if ((PARTS[after.id].minRarity ?? 0) > after.rarity) after.id = rollPart(rng, m.sel, after.rarity).id;
      start(w, p, prop, { kind: 'plinko', path, slot, delta, before: { ...cur }, after, partSlot: m.sel, risk: m.risk }, PLINKO.dropTime);
      return;
    }
    case 'wheel': {
      if (!pay(w, p, m, cost)) return;
      let slice = rng.int(0, WHEEL.slices.length - 1);
      // the free spin never lands on the skull, and luck gives the bad slices a second chance
      const bad = (s: number) => ['tax', 'mob', 'skull'].includes(WHEEL.slices[s]);
      if ((WHEEL.slices[slice] === 'skull' && (m.spins === 0 || banditAbout(w))) || (bad(slice) && (m.golden || rng.chance(luck * 0.25)))) slice = rng.pick([0, 1, 4, 7, 8, 11]);
      start(w, p, prop, { kind: 'wheel', slice, id: WHEEL.slices[slice] }, WHEEL.spinTime);
      return;
    }
    case 'vault': {
      if (!pay(w, p, m, cost)) return;
      const show = vaultSpin(rng, luck, m.golden);
      start(w, p, prop, show, 0.8 + show.spins.length * VAULT.spinTime + (show.grand ? 1.5 : 0.4));
      return;
    }
    // the live games: the round starts here and ends when you say so, or when it goes wrong
    case 'dumpster': if (pay(w, p, m, cost)) start(w, p, prop, newDive(rng, m.risk, luck, m.golden), 1); return;
    case 'getaway': {
      if (!pay(w, p, m, cost)) return;
      const show = newDrive(rng, luck, m.golden);
      start(w, p, prop, show, GETAWAY.intro + Math.log(show.crash) / GETAWAY.climb);
      return;
    }
    case 'rats': if (pay(w, p, m, cost)) start(w, p, prop, newRace(m.sel, m.golden), 1); return;
  }
}

const sevensCell = (rng: Rng): string => SEVENS.symbols[rng.weighted(SEVENS.symbols.map((_, i) => i), (i) => SEVENS.weights[i])];
const sevensGrid = (rng: Rng): string[] => Array.from({ length: 9 }, () => sevensCell(rng));
/** Which of the five lines pay, and with what. */
export function sevensLines(grid: string[]): { line: number; sym: string }[] {
  const out: { line: number; sym: string }[] = [];
  SEVENS.lines.forEach((rows, line) => {
    const on = rows.map((r, c) => grid[c * 3 + r]), real = on.filter((s) => s !== 'wild');
    if (real.every((s) => s === real[0])) out.push({ line, sym: real[0] ?? 'seven' });
  });
  return out;
}
/** The reel worth respinning: the one with the most lines waiting on it (-1 = none). */
export function bestHold(grid: string[]): number {
  let best = -1, top = 0;
  for (let c = 0; c < 3; c++) {
    let n = 0;
    for (const rows of SEVENS.lines) {
      const other = [0, 1, 2].filter((q) => q !== c).map((q) => grid[q * 3 + rows[q]]), real = other.filter((s) => s !== 'wild');
      if (real.length < 2 || real[0] === real[1]) n += ({ seven: 4, clover: 3, shoe: 2 } as Record<string, number>)[real[0]] ?? 1.5;
    }
    if (n > top) { top = n; best = c; }
  }
  return best;
}
function startSevens(w: World, p: Player, prop: Prop, grid: string[], held: number): void {
  const lines = sevensLines(grid), rank = ['cherry', 'bullet', 'bell', 'shoe', 'clover', 'seven'];
  const win = lines.map((l) => l.sym).sort((a, b) => rank.indexOf(b) - rank.indexOf(a))[0] ?? '';
  start(w, p, prop, { kind: 'sevens', grid, lines, win, held }, SEVENS.spinTime * (held >= 0 ? 0.8 : 1));
}

function shuffle<T>(rng: Rng, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = rng.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const banditAbout = (w: World) => w.enemies.some((e) => e.type === 'bandit' && !e.dead);

// ------------------------------------------------------------------ BUFFET BONANZA

export function buffetSpin(rng: Rng, luck = 0, golden = false): Extract<Show, { kind: 'buffet' }> {
  const B = BUFFET, n = B.cols * B.rows;
  const food = (bells: boolean) => (bells && rng.chance(B.bell) ? 'dinner' : B.foods[rng.weighted(B.foods.map((_, i) => i), (i) => B.weights[i])]);
  const spins: Extract<Show, { kind: 'buffet' }>['spins'] = [];
  let pay = 0, chains = 0, todo = golden ? 0 : 1, freeLeft = golden ? B.bonusSpins : 0, charm = false, gun = false;
  while (todo > 0 || freeLeft > 0) {
    const free = todo === 0;
    if (free) freeLeft--; else todo--;
    // cells are stored column by column, top to bottom
    let grid = Array.from({ length: n }, () => food(true));
    // clovers quietly nudge a dud toward one win
    if (rng.chance(Math.min(0.15, luck * 0.05))) { const f = rng.pick(B.foods); for (let k = 0; k < 8; k++) grid[rng.int(0, n - 1)] = f; }
    const first = cols(grid), steps: (typeof spins)[number]['steps'] = [];
    const bells = grid.filter((s) => s === 'dinner').length;
    let mult = golden ? B.bonusMult : free ? 2 : 1;
    for (let chain = 0; chain < 12; chain++) {
      const win: number[] = [], foods: string[] = [];
      let got = 0;
      for (const f of B.foods) {
        const at = grid.map((s, i) => (s === f ? i : -1)).filter((i) => i >= 0);
        if (at.length < 8) continue;
        foods.push(f); win.push(...at);
        got += B.pays[f][at.length >= 12 ? 2 : at.length >= 10 ? 1 : 0];
      }
      if (!win.length) break;
      pay += got * mult;
      // eat them, drop the rest, and fill from the top
      const next: string[] = [];
      for (let c = 0; c < B.cols; c++) {
        const keep = grid.slice(c * B.rows, (c + 1) * B.rows).filter((_, r) => !win.includes(c * B.rows + r));
        next.push(...Array.from({ length: B.rows - keep.length }, () => food(false)), ...keep);
      }
      steps.push({ win, foods, mult, pay: got * mult, next: next.slice() });
      grid = next;
      mult++;
    }
    chains = Math.max(chains, steps.length);
    if (steps.length >= B.charmAt) charm = true;
    if (steps.length >= B.gunAt) gun = true;
    spins.push({ grid: first, steps, bells, free, at: 0 });
    if (bells >= B.bellsForFree && !free) freeLeft += B.freeSpins;
  }
  return { kind: 'buffet', spins, pay, chains, charm, gun };
}
const cols = (g: string[]): string[][] => Array.from({ length: BUFFET.cols }, (_, c) => g.slice(c * BUFFET.rows, (c + 1) * BUFFET.rows));

// ------------------------------------------------------------------ VAULT CRACKER

export function vaultSpin(rng: Rng, luck = 0, golden = false): Extract<Show, { kind: 'vault' }> {
  const V = VAULT;
  const cells: (VaultCell | null)[] = Array.from({ length: V.cells }, () => null);
  const coin = (): VaultCell => {
    const x = rng.next();
    if (x < V.charmChance) return { k: 'charm', v: 0 };
    if (x < V.charmChance + V.gunChance) return { k: 'gun', v: 0 };
    if (x < V.charmChance + V.gunChance + V.doubleChance) return { k: 'double', v: 0 };
    return { k: 'coin', v: rng.weighted(V.values, (q) => q.w).v };
  };
  const order = shuffle(rng, cells.map((_, i) => i));
  const first = order.slice(0, golden ? V.bonusStart : V.start);
  for (const i of first) cells[i] = coin();
  const spins: Extract<Show, { kind: 'vault' }>['spins'] = [{ cells: cells.slice(), fresh: first, left: V.respins }];
  let left = V.respins;
  while (left > 0 && cells.some((c) => !c)) {
    const fresh: number[] = [];
    for (let i = 0; i < V.cells; i++) if (!cells[i] && rng.chance(V.coinChance * (1 + Math.min(2, luck) * 0.04))) { cells[i] = coin(); fresh.push(i); }
    left = fresh.length ? V.respins : left - 1;
    spins.push({ cells: cells.slice(), fresh, left });
  }
  const grand = cells.every(Boolean);
  let mult = 1, pay = 0, charms = 0, guns = 0;
  for (const c of cells) if (c) { if (c.k === 'double') mult *= 2; else if (c.k === 'coin') pay += c.v; else if (c.k === 'charm') charms++; else guns++; }
  return { kind: 'vault', spins, pay: pay * mult + (grand ? V.grandPays : 0), charms, guns, mult, grand };
}

// ------------------------------------------------------------------ paying out

/** Runs every step: when a machine's show is over, hand out what it won. */
export function stepMachines(w: World, dt: number): void {
  for (const prop of w.floor.props) {
    const m = prop.machine;
    if (!m || m.phase !== 'spin') continue;
    if (m.show?.kind === 'dumpster' && m.show.hit < 0) continue; // waiting for you to pick a bag
    if (m.show?.kind === 'rats' && m.show.winner < 0) { stepRace(w, m, m.show, dt, rngOf(w)); continue; }
    m.busy -= dt * (m.fast ? TURBO : 1);
    if (m.busy > 0) continue;
    m.busy = 0; m.phase = 'result';
    const p = w.players.find((q) => q.id === m.by);
    if (p) {
      const wasDouble = m.show?.kind === 'double';
      finish(w, p, m);
      // chips you just won can be doubled, unless you walk away
      if (!wasDouble) { m.stake = m.won > 0 && m.phase === 'result' && !m.golden && m.free === 0 ? m.won : 0; m.doubled = 0; }
      if (m.pot) dropPot(w, p, m);
      const b = BONUS[m.kind];
      if (!wasDouble && m.heat >= b.need && m.hot === 0) { m.heat = 0; m.hot = b.spins; m.free += b.spins; w.events.push({ type: 'bonusReady', propId: prop.id }); }
    }
    w.events.push({ type: 'spinEnd', propId: prop.id, good: m.good });
  }
}

const giveCharms = (w: World, p: Player, title: string, bonus: number) => { p.picks.push(charmPick(w, title, charmTier(rngOf(w), w.floorIndex, bonus))); hint(w, 'charm'); };
function giveGun(w: World, p: Player, title: string, bonus: number): void {
  // three different guns of the same quality: choose how you want to play
  const rng = rngOf(w), r = rollTier(rng, w.floorIndex, bonus);
  const not = [p.weapon.baseId, p.stash?.baseId ?? ''];
  const pick: Pick = { title, options: [], chips: Math.round(60 * econ(w.floorIndex)) };
  for (let i = 0; i < 3; i++) { const g = rollGear(newId(w), rng, r, not); not.push(g.baseId); pick.options.push({ kind: 'gun', gear: g }); }
  p.picks.push(pick);
}

function finish(w: World, p: Player, m: Machine): void {
  const show = m.show!, E = econ(w.floorIndex), full = MACHINES[m.kind].bets[m.bet] * E;
  // wins are a multiple of what you actually put in, so discounts can never turn a machine into a cash printer
  let bet = m.paid > 0 ? Math.min(m.paid, full) : full;
  // a golden live round pays on your average bet, so small bets cannot buy a huge free one
  if (m.golden && (show.kind === 'dumpster' || show.kind === 'getaway' || show.kind === 'rats')) { bet = Math.min(full, m.put / BONUS[m.kind].need); m.put = 0; }
  switch (show.kind) {
    case 'double': {
      if (show.won) { win(w, p, m, show.stake); m.stake = show.stake * 2; m.doubled++; m.won = m.stake; m.good = m.doubled >= 3 ? 3 : m.doubled >= 2 ? 2 : 1; m.msg = m.doubled >= DOUBLE.max ? `${m.stake} CHIPS. The dealer has gone home.` : `DOUBLED! ${m.stake} CHIPS`; if (m.doubled >= DOUBLE.max) m.stake = 0; }
      else { p.chips -= Math.min(p.chips, show.stake); m.stake = 0; m.won = 0; m.msg = 'NOTHING. It was fair, though.'; m.good = 0; }
      break;
    }
    case 'sevens': {
      if (!show.lines.length) {
        if (show.held < 0) lost(w, p, m);
        m.holdReel = m.golden || m.free > 0 ? -1 : bestHold(show.grid); m.canHold = m.holdReel >= 0;
        m.msg = m.canHold ? 'SO CLOSE. Hold two and respin one?' : 'Nothing. The machine feels bad about it.'; m.good = 0;
        break;
      }
      m.dry = 0; m.good = 1;
      const n = (id: string) => show.lines.filter((l) => l.sym === id).length, x = m.golden ? 2 : 1;
      const chips = bet * x * (n('bell') * SEVENS.bellPays + n('bullet') * SEVENS.bulletPays + n('seven') * SEVENS.sevenPays);
      if (chips > 0) win(w, p, m, chips);
      if (n('cherry')) healPlayer(p, p.maxHp * SEVENS.cherryHeal * n('cherry') * x);
      if (n('bullet')) fillUp(p);
      if (n('clover')) { giveCharms(w, p, 'LUCKY 7s: PICK A CHARM', m.bet * 0.9 + (n('clover') - 1) * 0.8 + (x - 1) * 0.6); m.good = 2; }
      if (n('shoe')) { m.free += 3 * n('shoe'); m.good = 2; }
      if (n('seven')) { giveCharms(w, p, '777: PICK A CHARM', 1.6 + m.bet); giveGun(w, p, '777: PICK A GUN', 1.2 + m.bet * 0.4); m.good = 3; w.stats.jackpots++; }
      if (show.lines.length >= 3) m.good = Math.max(m.good, 2);
      m.msg = (show.lines.length > 1 ? `${show.lines.length} LINES!  ` : '') + SEVENS.wins.filter((q) => n(q.id)).reverse().map((q) => (q.id === 'bell' || q.id === 'bullet' ? '' : q.label)).filter(Boolean).concat(chips > 0 ? [`${Math.round(chips)} CHIPS`] : []).join(' + ');
      break;
    }
    case 'gunsmith':
      // nothing is final until the player says so
      m.phase = 'offer'; m.good = show.feature ? 3 : 1;
      m.msg = show.feature ? 'FEATURE! Every part up one rarity, plus an extra slot' : 'Take it, or leave it?';
      if (show.feature) w.stats.features++;
      break;
    case 'buffet': {
      const chips = bet * show.pay;
      if (chips > 0) win(w, p, m, chips);
      if (show.charm) giveCharms(w, p, `${show.chains} CHAINS: PICK A CHARM`, m.bet * 0.8);
      if (show.gun) giveGun(w, p, `${show.chains} CHAINS: PICK A GUN`, 0.6 + m.bet * 0.5);
      const beat = show.pay >= 1;
      if (!beat && !show.charm) lost(w, p, m); else m.dry = 0;
      m.good = show.pay >= 8 || show.gun ? 3 : show.pay >= 2.5 || show.charm ? 2 : beat ? 1 : 0;
      m.msg = chips > 0 ? `${Math.round(chips)} chips` + (show.charm ? ' + a CHARM' : '') + (show.gun ? ' + a GUN' : '') : 'Everyone is still hungry.';
      break;
    }
    case 'bells': {
      const o = show.outcome;
      if (o === 'lose') { lost(w, p, m); m.msg = 'HA. HA. HA.'; break; }
      m.dry = 0; m.good = 2;
      if (o === 'horns') { p.picks.push(charmPick(w, 'SIGN HERE. AND HERE.', 3, 'curse')); m.msg = 'A CURSED CHARM. Read it first.'; }
      else if (o === 'halo') { giveGun(w, p, 'A GIFT. DEFINITELY A GIFT.', BELLS.haloTier); m.msg = 'A GUN you should not have yet'; m.good = 3; }
      else if (o === 'soul') { p.bonusHp += BELLS.soulHp; refreshPlayer(p); p.hp = p.maxHp; m.msg = `+${BELLS.soulHp} MAX HEALTH, fully healed`; }
      else if (o === 'fire') { ambush(w, p, BELLS.mob); m.msg = 'AMBUSH! They are loaded with chips, though.'; m.good = -1; p.menu = null; }
      else { summonBandit(w, p); m.msg = '6 6 6'; m.good = -1; p.menu = null; }
      break;
    }
    case 'plinko': {
      const g = p.weapon;
      g.parts[show.partSlot] = show.after; refreshGear(g);
      p.mag = Math.min(p.mag, gunStats(p).magSize);
      if (show.delta <= 0) lost(w, p, m); else m.dry = 0;
      m.good = show.delta >= 4 ? 3 : show.delta >= 2 ? 2 : show.delta > 0 ? 1 : show.delta < 0 ? -1 : 0;
      m.msg = show.delta > 0 ? `${PARTS[show.after.id].name}: UP ${show.delta}!` : show.delta < 0 ? `${PARTS[show.after.id].name}: down ${-show.delta}. Ouch.` : 'Exactly where it started.';
      break;
    }
    case 'wheel': {
      m.good = 1;
      const id = show.id;
      m.msg = WHEEL.labels[show.id as keyof typeof WHEEL.labels];
      if (id === 'charm') { giveCharms(w, p, 'WHEEL PRIZE: PICK A CHARM', 0.8); m.good = 2; }
      else if (id === 'chips') win(w, p, m, WHEEL.chips * E);
      else if (id === 'chips2') { win(w, p, m, WHEEL.chips2 * E); m.good = 3; }
      else if (id === 'heal') healPlayer(p, p.maxHp);
      else if (id === 'gun') { giveGun(w, p, 'WHEEL PRIZE: PICK A GUN', 0.8); m.good = 2; }
      else if (id === 'maxhp') { p.bonusHp += 12; refreshPlayer(p); m.good = 2; }
      else if (id === 'again') { m.free++; m.good = 1; }
      else if (id === 'feature') { feature(w, p); m.good = 3; }
      else {
        m.good = -1; p.losses++;
        if (id === 'tax') { const t = Math.floor(p.chips * WHEEL.tax); p.chips -= t; m.msg = `THE HOUSE TAKES ${t} CHIPS`; }
        else if (id === 'mob') { ambush(w, p, 5); m.msg = 'AMBUSH!'; p.menu = null; }
        else { summonBandit(w, p); m.msg = 'OH NO.'; p.menu = null; }
      }
      break;
    }
    case 'vault': {
      if (show.pay > 0) win(w, p, m, bet * show.pay);
      for (let i = 0; i < Math.min(3, show.charms); i++) giveCharms(w, p, 'VAULT: PICK A CHARM', 0.8 + m.bet * 0.8);
      for (let i = 0; i < Math.min(2, show.guns); i++) giveGun(w, p, 'VAULT: PICK A GUN', 0.8 + m.bet * 0.5);
      if (show.grand) { p.picks.push(bossPick(w, 3, 'THE GRAND')); w.stats.jackpots++; }
      const good = show.pay >= 1 || show.charms || show.guns;
      if (!good) lost(w, p, m); else m.dry = 0;
      m.good = show.grand || show.pay >= 5 ? 3 : show.pay >= 1.5 || show.charms || show.guns ? 2 : good ? 1 : 0;
      m.msg = show.grand ? 'THE GRAND!!!' : `${Math.round(bet * show.pay)} chips` + (show.charms ? ` + ${show.charms} CHARM${show.charms > 1 ? 'S' : ''}` : '') + (show.guns ? ' + a GUN' : '');
      break;
    }
    case 'dumpster': {
      if (show.hit >= 0 && show.bags[show.hit] === 'coon') { lost(w, p, m); m.msg = 'RACCOON! It took everything. It has a family.'; break; }
      win(w, p, m, bet * show.mult); m.dry = 0;
      if (show.charm) giveCharms(w, p, 'FOUND IN THE TRASH: PICK A CHARM', 0.5 + m.bet * 0.8);
      m.good = show.mult >= 8 ? 3 : show.mult >= 2.5 || show.charm ? 2 : 1;
      m.msg = `${m.won} chips` + (show.charm ? ' + a CHARM' : '');
      break;
    }
    case 'getaway': {
      if (show.crash >= GETAWAY.cap && !show.bail) show.bail = GETAWAY.cap; // you actually made it to Mexico
      if (!show.bail) { lost(w, p, m); m.msg = show.crash <= 1 ? 'The car would not start.' : `BUSTED at x${show.crash.toFixed(2)}`; break; }
      win(w, p, m, bet * show.bail); m.dry = 0;
      const charm = show.bail >= GETAWAY.charmAt, gun = show.bail >= GETAWAY.gunAt;
      if (charm) giveCharms(w, p, 'THE GETAWAY: PICK A CHARM', 0.8 + m.bet * 0.8);
      if (gun) giveGun(w, p, 'IN THE TRUNK: PICK A GUN', 0.8 + m.bet * 0.5);
      m.good = show.bail >= 8 ? 3 : show.bail >= 2.5 ? 2 : 1;
      m.msg = `${m.won} chips` + (charm ? ' + a CHARM' : '') + (gun ? ' + a GUN' : '');
      break;
    }
    case 'rats': {
      const rat = RATS.field[show.winner];
      if (show.winner !== show.pick) { lost(w, p, m); m.msg = `${rat.name} wins. Yours found a crumb.`; break; }
      win(w, p, m, bet * rat.pays); m.dry = 0;
      const charm = show.winner === RATS.charmRat;
      if (charm) giveCharms(w, p, 'GARY DID IT: PICK A CHARM', 0.8 + m.bet * 0.8);
      m.good = rat.pays >= 8 ? 3 : rat.pays >= 3 ? 2 : 1;
      m.msg = `${m.won} chips` + (charm ? ' + a CHARM' : '');
      break;
    }
  }
}

function takeOffer(w: World, p: Player, m: Machine): void {
  const show = m.show;
  if (show?.kind !== 'gunsmith') return;
  const g = p.weapon;
  g.parts = show.parts; refreshGear(g);
  if (show.feature) { g.featureLevel++; g.durability = GEAR_TUNING.maxDurability; }
  p.mag = Math.min(p.mag, gunStats(p).magSize);
  m.phase = 'idle'; m.show = null; m.msg = 'Fitted.';
  w.events.push({ type: 'sound', name: show.feature ? 'feature' : 'equip' });
}

/** D26 — a FEATURE without the machine: every part up one, one more slot. */
export function feature(w: World, p: Player): void {
  const g = p.weapon, rng = rngOf(w);
  for (const q of g.parts) if (q && q.rarity < 7) q.rarity++;
  if (g.parts.length < CORE_PARTS + 2) g.parts.push(rollPart(rng, g.parts.length, rollTier(rng, w.floorIndex, 1)));
  g.featureLevel++; g.durability = GEAR_TUNING.maxDurability;
  refreshGear(g);
  w.stats.features++;
}

export function fillUp(p: Player): void {
  const st = gunStats(p);
  p.mag = st.magSize; p.reserve = Math.max(p.reserve, st.magSize * 14);
  p.weapon.durability = GEAR_TUNING.maxDurability;
  if (p.stash) { p.stash.durability = GEAR_TUNING.maxDurability; p.stash.reserve = Math.max(p.stash.reserve, p.stash.mag * 10); }
}

// ------------------------------------------------------------------ when it goes wrong

/** A clear spot near the player, in the same room as them. */
export function spotNear(w: World, p: Player, min: number, max: number, r: number): { x: number; y: number } {
  const rng = rngOf(w), f = w.floor;
  const boss = inBossRoom(f, p.x, p.y), side = sideRoomAt(f, p.x, p.y);
  for (let k = 0; k < 90; k++) {
    const a = rng.range(0, Math.PI * 2), d = rng.range(k < 60 ? min : 70, max);
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (blocked(f, x, y, r + 4, 0, true) || isSafeTile(tileAtWorld(f, x, y)) || inBossRoom(f, x, y) !== boss || sideRoomAt(f, x, y) !== side) continue;
    return { x, y };
  }
  return { x: p.x + 60, y: p.y };
}

/** Where trouble starts: outside, if you are hiding in a bathroom. */
function trouble(w: World, p: Player): Player | { x: number; y: number } {
  const b = p.inSafeRoom ? w.floor.bathrooms.slice().sort((a, c) => dist(p.x, p.y, a.tx * 48, a.ty * 48) - dist(p.x, p.y, c.tx * 48, c.ty * 48))[0] : null;
  return b ? { x: (b.side === 'west' ? b.tx + b.tw + 4 : b.tx - 4) * 48, y: (b.ty + 2.5) * 48 } : p;
}

export function ambush(w: World, p: Player, n: number): void {
  const rng = rngOf(w), at = trouble(w, p) as Player;
  const pool = Object.keys(ENEMIES).filter((id) => ['drunk', 'dealer', 'waitress', 'dancer', 'bachelorette', 'capsule', 'rabbit', 'towelboy'].includes(id));
  for (let i = 0; i < n; i++) {
    const type = rng.pick(pool), s = spotNear(w, at, 230, 420, 16);
    const e = spawnEnemy(w, type, s.x, s.y, w.floor.def.level, 'comped');
    e.angry = true; e.state = 'chase'; e.cd = 1 + rng.next();
    w.events.push({ type: 'security', x: s.x, y: s.y });
  }
}

export function summonBandit(w: World, p: Player): void {
  const s = spotNear(w, trouble(w, p) as Player, 260, 420, ENEMIES.bandit.radius);
  const e = spawnEnemy(w, 'bandit', s.x, s.y, w.floor.def.level);
  e.angry = true; e.state = 'chase'; e.cd = 2;
  w.events.push({ type: 'bossRoomEntered', boss: 'bandit' });
  say(w, 'bigcasino', 'Oh, you did NOT just wake him up. Everybody out. EVERYBODY OUT.');
}

