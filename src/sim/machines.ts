// The rules of every slot machine (D7, D19, D22, D25, D26). When you pull the lever the whole result is worked
// out at once and stored as a "show" for the screen to act out; the prizes arrive when the show ends.
// Odds and prices: src/data/machines.ts.

import { econ, price } from '../data/balance';
import { ENEMIES } from '../data/enemies';
import { BELLS, BUFFET, GREED, GUNSMITH, MACHINES, PLINKO, SEVENS, VAULT, WHEEL } from '../data/machines';
import { CORE_PARTS, GEAR_TUNING, PARTS } from '../data/weapons';
import { charmStats, charmTier, gunStats, refreshPlayer } from './charms';
import { blocked, bossPick, charmPick, dist, healPlayer, hint, newId, rngOf, say } from './core';
import { spawnEnemy } from './ai';
import { refreshGear, rollGear, rollPart, rollTier } from './gear';
import { inBossRoom, isSafeTile, sideRoomAt, tileAtWorld } from './map';
import type { Rng } from './rng';
import type { Machine, Part, Pick, Player, Prop, Show, VaultCell, World } from './types';

// ------------------------------------------------------------------ prices

export function machinePrice(w: World, p: Player, m: Machine): number {
  const def = MACHINES[m.kind];
  let base = def.bets[m.bet];
  if (m.kind === 'gunsmith') base *= Math.pow(GUNSMITH.lockCostMult, p.weapon.locks.filter(Boolean).length);
  base *= m.kind === 'wheel' ? Math.pow(2, m.paidSpins) : Math.pow(1 + GREED, m.paidSpins);
  if (w.floor.rule === 'prices') base *= 1.6;
  return price(base * charmStats(p).price, w.floorIndex);
}
export const holdPrice = (w: World, p: Player, m: Machine): number => price(MACHINES.sevens.bets[m.bet] * SEVENS.holdPrice * charmStats(p).price, w.floorIndex);

/** Better luck: clovers, and chips you have thrown into this machine (D19). */
const luckOf = (w: World, p: Player, m: Machine): number => charmStats(p).luck + Math.min(1.5, m.fed / (200 * econ(w.floorIndex)));

function pay(w: World, p: Player, m: Machine, cost: number): boolean {
  if (m.free > 0) { m.free--; m.paid = 0; return true; }
  if (rngOf(w).chance(charmStats(p).free)) { m.paid = 0; w.events.push({ type: 'text', x: p.x, y: p.y - 60, text: 'ON THE HOUSE!', color: 0x9aff6a }); return true; }
  if (p.chips < cost) { w.events.push({ type: 'sound', name: 'deny' }); return false; }
  p.chips -= cost; m.paid = cost; m.paidSpins++;
  return true;
}

function start(w: World, p: Player, prop: Prop, show: Show, seconds: number): void {
  const m = prop.machine!;
  m.show = show; m.busy = m.busyMax = seconds; m.phase = 'spin'; m.by = p.id; m.spins++; m.won = 0; m.msg = ''; m.good = 0; m.canHold = false;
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
  if (op === 'skip') { if (m.phase === 'spin') m.busy = Math.min(m.busy, 0.01); return; }
  if (m.phase === 'spin') return;
  if (op === 'bet') { m.bet = Math.max(0, Math.min(MACHINES[m.kind].bets.length - 1, m.bet + n)); m.canHold = false; w.events.push({ type: 'sound', name: 'lock' }); return; }
  if (op === 'wager') { m.wager = (['chips', 'blood', 'gun'] as const)[n]; w.events.push({ type: 'sound', name: 'lock' }); return; }
  if (op === 'risk') { m.risk = Math.max(0, Math.min(2, n)); w.events.push({ type: 'sound', name: 'lock' }); return; }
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
    p.chips -= cost;
    const reels = m.show.reels.slice(), pair = reels[0] === reels[1] ? reels[0] : reels[1] === reels[2] ? reels[1] : reels[0];
    const odd = reels.findIndex((r) => r !== pair);
    const hit = rng.chance(SEVENS.holdHit + luckOf(w, p, m) * 0.05);
    reels[odd] = hit ? pair : rng.pick(SEVENS.symbols.filter((s) => s !== pair));
    start(w, p, prop, { kind: 'sevens', reels, win: hit ? pair : '', held: true }, SEVENS.spinTime * 0.8);
    m.paid = cost;
    return;
  }
  if (op !== 'spin') return;
  spin(w, p, prop, rng);
}

function spin(w: World, p: Player, prop: Prop, rng: Rng): void {
  const m = prop.machine!, luck = luckOf(w, p, m), i = w.floorIndex;
  const cost = machinePrice(w, p, m);
  switch (m.kind) {
    case 'sevens': {
      if (!pay(w, p, m, cost)) return;
      const mustWin = m.dry >= SEVENS.maxDry;
      const total = SEVENS.wins.reduce((a, b) => a + b.w, 0);
      let won = '';
      if (mustWin || rng.chance(total / (total + SEVENS.lose * (1 - Math.min(0.4, luck * 0.12))))) won = rng.weighted(SEVENS.wins, (x) => x.w * (x.id === 'cherry' && p.hp < p.maxHp * 0.4 ? 2 : x.id === 'cherry' && p.hp >= p.maxHp ? 0.35 : 1)).id;
      if (w.floorIndex === 0 && w.stats.spins === 0) won = 'clover'; // the very first spin of a run is always a charm: that is what the machines are for
      let reels: string[];
      if (won) reels = [won, won, won];
      else {
        const [a, b, c] = shuffle(rng, SEVENS.symbols.slice());
        reels = rng.chance(SEVENS.pairOnLoss) ? shuffle(rng, [a, a, b]) : [a, b, c];
      }
      start(w, p, prop, { kind: 'sevens', reels, win: won, held: false }, SEVENS.spinTime);
      return;
    }
    case 'gunsmith': {
      if (!pay(w, p, m, cost)) return;
      const g = p.weapon, locks = g.locks.filter(Boolean).length;
      const bonus = luck + (locks === 0 ? GUNSMITH.noLockBonus : 0);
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
      const show = buffetSpin(rng, luck);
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
      const outcome = rng.weighted(BELLS.outcomes, (o) => (o.id === 'lose' ? o.w / (1 + boost + luck * 0.3) : o.id === 'halo' ? o.w * (1 + boost) : o.id === 'six' && (m.spins === 0 || w.floor.coaster || banditAbout(w)) ? 0 : o.w)).id;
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
      const delta = PLINKO.risks[m.risk].slots[slot];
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
      if ((WHEEL.slices[slice] === 'skull' && (m.spins === 0 || banditAbout(w))) || (bad(slice) && rng.chance(luck * 0.25))) slice = rng.pick([0, 1, 4, 7, 8, 11]);
      start(w, p, prop, { kind: 'wheel', slice, id: WHEEL.slices[slice] }, WHEEL.spinTime);
      return;
    }
    case 'vault': {
      if (!pay(w, p, m, cost)) return;
      const show = vaultSpin(rng, luck);
      start(w, p, prop, show, 0.8 + show.spins.length * VAULT.spinTime + (show.grand ? 1.5 : 0.4));
      return;
    }
  }
}

function shuffle<T>(rng: Rng, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = rng.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const banditAbout = (w: World) => w.enemies.some((e) => e.type === 'bandit' && !e.dead);

// ------------------------------------------------------------------ BUFFET BONANZA

export function buffetSpin(rng: Rng, luck = 0): Extract<Show, { kind: 'buffet' }> {
  const B = BUFFET, n = B.cols * B.rows;
  const food = (bells: boolean) => (bells && rng.chance(B.bell) ? 'dinner' : B.foods[rng.weighted(B.foods.map((_, i) => i), (i) => B.weights[i])]);
  const spins: Extract<Show, { kind: 'buffet' }>['spins'] = [];
  let pay = 0, chains = 0, todo = 1, freeLeft = 0, charm = false, gun = false;
  while (todo > 0 || freeLeft > 0) {
    const free = todo === 0;
    if (free) freeLeft--; else todo--;
    // cells are stored column by column, top to bottom
    let grid = Array.from({ length: n }, () => food(true));
    // clovers quietly nudge a dud toward one win
    if (rng.chance(Math.min(0.15, luck * 0.05))) { const f = rng.pick(B.foods); for (let k = 0; k < 8; k++) grid[rng.int(0, n - 1)] = f; }
    const first = cols(grid), steps: (typeof spins)[number]['steps'] = [];
    const bells = grid.filter((s) => s === 'dinner').length;
    let mult = free ? 2 : 1;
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

export function vaultSpin(rng: Rng, luck = 0): Extract<Show, { kind: 'vault' }> {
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
  const first = order.slice(0, V.start);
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
    m.busy -= dt;
    if (m.busy > 0) continue;
    m.busy = 0; m.phase = 'result';
    const p = w.players.find((q) => q.id === m.by);
    if (p) finish(w, p, m);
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
  const bet = m.paid > 0 ? Math.min(m.paid, full) : full;
  switch (show.kind) {
    case 'sevens': {
      if (!show.win) {
        lost(w, p, m);
        const [a, b, c] = show.reels;
        m.canHold = a === b || b === c || a === c;
        m.msg = m.canHold ? 'SO CLOSE. Hold the pair?' : 'Nothing. The machine feels bad about it.'; m.good = 0;
        break;
      }
      m.dry = 0; m.good = 1;
      const deal = SEVENS.wins.find((x) => x.id === show.win)!;
      m.msg = deal.label;
      if (show.win === 'cherry') healPlayer(p, p.maxHp * 0.35);
      else if (show.win === 'bell') win(w, p, m, bet * SEVENS.bellPays);
      else if (show.win === 'bullet') fillUp(p);
      else if (show.win === 'clover') { giveCharms(w, p, 'LUCKY 7s: PICK A CHARM', m.bet * 0.9); m.good = 2; }
      else if (show.win === 'shoe') { m.free += 3; m.good = 2; }
      else { win(w, p, m, bet * SEVENS.sevenPays); giveCharms(w, p, '777: PICK A CHARM', 1.6 + m.bet); giveGun(w, p, '777: PICK A GUN', 1.2 + m.bet * 0.4); m.good = 3; w.stats.jackpots++; }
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

