// The three games you play with your hands (D5): DUMPSTER DIVE, THE GETAWAY and RAT RACE.
// Unlike the slot machines, the round goes on while it is on screen and you decide when it ends.
// Paying out is in machines.ts. Odds and prices: src/data/machines.ts.

import { DUMPSTER, GETAWAY, RATS } from '../data/machines';
import type { Rng } from './rng';
import type { Machine, Show, World } from './types';

type Dive = Extract<Show, { kind: 'dumpster' }>;
type Drive = Extract<Show, { kind: 'getaway' }>;
type Race = Extract<Show, { kind: 'rats' }>;
const sound = (w: World, name: string) => w.events.push({ type: 'sound', name });

// ------------------------------------------------------------------ DUMPSTER DIVE

const BAGS = DUMPSTER.cols * DUMPSTER.rows;
/** What `clean` clean bags are worth with this many raccoons about, x the bet. */
export function diveMult(clean: number, coons: number): number {
  if (!clean) return 0;
  let m = DUMPSTER.edge;
  for (let i = 0; i < clean; i++) m *= (BAGS - i) / Math.max(1, BAGS - coons - i);
  return Math.min(DUMPSTER.cap, m);
}
export function newDive(rng: Rng, risk: number, luck: number, golden: boolean): Dive {
  const coons = DUMPSTER.risks[risk].coons, order = Array.from({ length: BAGS }, (_, i) => i);
  for (let i = BAGS - 1; i > 0; i--) { const j = rng.int(0, i); [order[i], order[j]] = [order[j], order[i]]; }
  const bags: Dive['bags'] = Array.from({ length: BAGS }, () => 'clean');
  for (const i of order.slice(0, coons)) bags[i] = 'coon';
  if (rng.chance(DUMPSTER.charmChance + Math.min(0.2, luck * 0.06))) bags[order[coons]] = 'charm';
  return { kind: 'dumpster', bags, open: [], coons, mult: golden ? -1 : 0, hit: -1, charm: false }; // mult -1: the first bag is safe
}
export function dig(w: World, m: Machine, n: number): void {
  const s = m.show as Dive;
  if (s.kind !== 'dumpster' || s.hit >= 0 || !s.bags[n] || s.open.includes(n)) return;
  // TRASH DAY: if something lives in the first bag, it moves next door before you look
  if (s.mult < 0 && s.bags[n] === 'coon') { const to = s.bags.indexOf('clean'); s.bags[to] = 'coon'; s.bags[n] = 'clean'; }
  s.open.push(n);
  if (s.bags[n] === 'coon') { s.hit = n; m.busy = m.busyMax = DUMPSTER.biteTime; sound(w, 'curse'); return; }
  if (s.bags[n] === 'charm') { s.charm = true; sound(w, 'prize'); } else sound(w, 'vaultCoin');
  s.mult = diveMult(s.open.length, s.coons);
  if (s.mult >= DUMPSTER.cap || s.open.length >= BAGS - s.coons) takeDive(m, s);
}
/** Climb out with what you have. `hit` then names the last clean bag, which marks the dive as over. */
function takeDive(m: Machine, s: Dive): void { s.hit = s.open[s.open.length - 1]; m.busy = 0.01; }

// ------------------------------------------------------------------ THE GETAWAY

export function newDrive(rng: Rng, luck: number, golden: boolean): Drive {
  const G = GETAWAY, lucky = Math.min(0.05, luck * 0.015), x = rng.next(), u = 1 - rng.next(); // u is never 0
  let crash = 1; // it does not even start
  if (golden) crash = G.goldenTo / u;
  else if (x < G.edge + lucky) crash = 1 / u;
  else if (x < G.edge + lucky + G.early) crash = 1 + (G.earlyTo - 1) * u;
  return { kind: 'getaway', crash: Math.min(G.cap, crash), bail: 0 };
}
/** The multiplier after this many seconds (the first few are spent turning the key). */
export const driveMult = (t: number): number => Math.exp(GETAWAY.climb * Math.max(0, t - GETAWAY.intro));

// ------------------------------------------------------------------ RAT RACE

export function newRace(pick: number, golden: boolean): Race {
  return { kind: 'rats', pick: RATS.field[pick] ? pick : 0, rats: RATS.field.map(() => ({ x: 0, v: 0, mood: 0, sniff: 0, zoom: 0 })), cheese: golden ? RATS.goldenCheese : RATS.cheese, since: 0, t: 0, winner: -1 };
}
export function throwCheese(w: World, m: Machine): void {
  const s = m.show as Race;
  if (s.kind !== 'rats' || s.cheese <= 0 || s.winner >= 0) return;
  const r = s.rats[s.pick];
  s.cheese--; s.since = 0; r.sniff = 0; r.zoom = RATS.zoomTime;
  sound(w, 'eat');
}
export function stepRace(w: World, m: Machine, s: Race, dt: number, rng: Rng): void {
  s.t += dt; s.since += dt;
  s.rats.forEach((r, i) => {
    r.zoom = Math.max(0, r.zoom - dt);
    if (r.sniff > 0) { r.sniff -= dt; return; }
    r.mood -= dt;
    if (r.mood <= 0) { r.mood = RATS.newMood; r.v = (RATS.field[i].speed / RATS.seconds) * (1 + rng.range(-RATS.wobble, RATS.wobble)); }
    if (r.zoom <= 0 && r.x > 0.04 && r.x < 0.93 && rng.chance(RATS.sniff * dt)) { r.sniff = RATS.sniffTime; return; }
    r.x += r.v * (r.zoom > 0 ? RATS.zoom : 1) * dt;
  });
  const first = s.rats.reduce((b, r, i) => (r.x > s.rats[b].x ? i : b), 0);
  if (s.rats[first].x >= 1) { s.winner = first; m.busy = m.busyMax = RATS.photo; sound(w, 'spinEnd'); }
}

// ------------------------------------------------------------------ F

/** Take the money: climb out, bail out, or hurry to the finish line. */
export function liveSkip(w: World, m: Machine, rng: Rng): void {
  const s = m.show!;
  if (s.kind === 'dumpster') {
    if (s.hit >= 0) m.busy = Math.min(m.busy, 0.01);
    else if (s.open.length) takeDive(m, s);
    else dig(w, m, rng.int(0, BAGS - 1)); // you paid to dig, so dig
  } else if (s.kind === 'getaway') {
    const at = driveMult(m.busyMax - m.busy);
    if (s.bail || at <= 1) return; // still turning the key
    s.bail = Math.min(at, s.crash); m.busy = 0.01;
  } else if (s.kind === 'rats') {
    for (let i = 0; i < 60 * 60 && s.winner < 0; i++) stepRace(w, m, s, 1 / 60, rng);
    m.busy = Math.min(m.busy, 0.01);
  }
}
