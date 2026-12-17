// Gear: weapons with a rarity, trait slots and stat "lines" (D24–D26).

import { RARITIES, RARITY_CHIPPY, RARITY_DARK_MATTER } from '../data/rarities';
import { GEAR_TUNING, STAT_LINES, TRAIT_IDS, TRAIT_TUNING, WEAPON_BASES, type StatLine } from '../data/weapons';
import type { Rng } from './rng';
import type { Gear, SpinResult } from './types';

export function makeGear(id: number, baseId: string, rarity: number, rng?: Rng): Gear {
  const slots: (string | null)[] = [];
  for (let i = 0; i < RARITIES[rarity].slots; i++) {
    // found gear comes with some traits already rolled; the starting pistol is blank
    slots.push(rng && rng.chance(0.6) ? rng.pick(TRAIT_IDS) : null);
  }
  const rolls = { damage: 1, fireRate: 1, magSize: 1, reloadTime: 1 } as Record<StatLine, number>;
  if (rng) for (const s of STAT_LINES) rolls[s] = rollLine(rng);
  const g: Gear = { id, baseId, rarity, slots, rolls, featureLevel: 0, durability: GEAR_TUNING.maxDurability, mag: 0, reserve: WEAPON_BASES[baseId].startReserve, lockSlots: slots.map(() => false), lockLines: [] };
  g.mag = effectiveStats(g).magSize;
  return g;
}

function rollLine(rng: Rng): number {
  const g = GEAR_TUNING;
  return Math.round((g.rollMin + (g.rollMax - g.rollMin) * Math.pow(rng.next(), g.rollSkew)) * 100) / 100;
}

export function rollRarity(rng: Rng, luck = 1): number {
  // luck > 1 makes the rarer tiers more likely
  const idx = RARITIES.map((_, i) => i);
  return rng.weighted(idx, (i) => RARITIES[i].dropWeight * Math.pow(luck, i / 3));
}

export function rollGear(id: number, rng: Rng, luck = 1): Gear {
  const base = rng.weighted(Object.values(WEAPON_BASES), (b) => b.dropWeight);
  return makeGear(id, base.id, rollRarity(rng, luck), rng);
}

export function gearName(g: Gear): string {
  return `${RARITIES[g.rarity].name} ${WEAPON_BASES[g.baseId].name}`;
}

function countTrait(g: Gear, id: string): number {
  let n = 0;
  for (const s of g.slots) if (s === id) n++;
  return n;
}

export interface EffectiveStats {
  damage: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  pellets: number;
  spread: number;
  bulletSpeed: number;
  range: number;
  knockback: number;
  bulletRadius: number;
  explodeRadius: number;
  critBonus: number;
  pierce: number;
  bounces: number;
  vampire: number;
  chipBonus: number;
  wearMult: number;
  broken: boolean;
}

// The numbers the weapon actually fights with: base x rarity x lines x features x traits.
export function effectiveStats(g: Gear): EffectiveStats {
  const b = WEAPON_BASES[g.baseId];
  const r = RARITIES[g.rarity];
  const feat = 1 + g.featureLevel * GEAR_TUNING.featureStatBonus;
  const t = TRAIT_TUNING;
  const broken = g.durability <= 0;
  let damage = b.damage * r.statMult * feat * g.rolls.damage * (1 + t.highrollerDamage * countTrait(g, 'highroller'));
  if (broken) damage *= GEAR_TUNING.brokenDamageMult;
  return {
    damage,
    fireRate: b.fireRate * (1 + (r.statMult - 1) * 0.25) * (1 + (feat - 1) * 0.5) * g.rolls.fireRate * (1 + t.hotstreakFireRate * countTrait(g, 'hotstreak')),
    magSize: Math.max(1, Math.round(b.magSize * (1 + (r.statMult - 1) * 0.4) * feat * g.rolls.magSize * (1 + t.deeppocketsMag * countTrait(g, 'deeppockets')))),
    // for reload a HIGHER line is better, so it divides the time
    reloadTime: (b.reloadTime / (g.rolls.reloadTime * (1 + (feat - 1) * 0.5))) * Math.pow(1 - t.quickhandsReload, countTrait(g, 'quickhands')),
    pellets: b.pellets,
    spread: b.spread,
    bulletSpeed: b.bulletSpeed,
    range: b.range,
    knockback: b.knockback ?? 0,
    bulletRadius: b.bulletRadius ?? 4,
    explodeRadius: b.explode?.radius ?? 0,
    critBonus: (b.critBonus ?? 0) + t.luckyCrit * countTrait(g, 'lucky'),
    pierce: (b.pierce ?? 0) + countTrait(g, 'piercing'),
    bounces: (b.bounces ?? 0) + countTrait(g, 'ricochet'),
    vampire: t.vampireHeal * countTrait(g, 'vampire'),
    chipBonus: t.chipmagnetBonus * countTrait(g, 'chipmagnet'),
    wearMult: Math.pow(t.sturdyWear, countTrait(g, 'sturdy')),
    broken,
  };
}

export function lockCount(g: Gear): number {
  return g.lockSlots.filter(Boolean).length + g.lockLines.length;
}

/** Price of one spin: base x rarity x 1.5 for every locked reel or line. */
export function spinCost(g: Gear): number {
  return Math.round(GEAR_TUNING.baseSpinCost * RARITIES[g.rarity].spinCostMult * Math.pow(GEAR_TUNING.lockCostMult, lockCount(g)));
}

export function featureChance(g: Gear): number {
  return GEAR_TUNING.featureChance * Math.pow(GEAR_TUNING.featureDecay, g.featureLevel);
}

/** Lock or unlock one trait reel or stat line. */
export function toggleLock(g: Gear, what: 'slot' | 'line', index: number): void {
  if (what === 'slot') {
    if (index >= 0 && index < g.slots.length) g.lockSlots[index] = !g.lockSlots[index];
  } else {
    const s = STAT_LINES[index];
    if (!s) return;
    if (g.lockLines.includes(s)) g.lockLines = g.lockLines.filter((x) => x !== s); else g.lockLines.push(s);
  }
}

// D25 / D26 — work out what a spin of the gear slot machine lands on.
export function rollSpin(g: Gear, rng: Rng, forceFeature = false): SpinResult {
  const gt = GEAR_TUNING;
  // locked reels and lines keep what they have
  const slots: (string | null)[] = g.slots.map((cur, i) => (g.lockSlots[i] ? cur : rng.chance(gt.blankReelChance) ? null : rng.pick(TRAIT_IDS)));
  const rolls = {} as Record<StatLine, number>;
  for (const s of STAT_LINES) rolls[s] = g.lockLines.includes(s) ? g.rolls[s] : rollLine(rng);
  const feature = forceFeature || rng.chance(featureChance(g));
  let newRarity = g.rarity;
  if (feature) {
    // a feature never makes a line worse
    for (const s of STAT_LINES) rolls[s] = Math.max(rolls[s], g.rolls[s]);
    for (let i = 0; i < slots.length; i++) if (slots[i] === null) slots[i] = g.slots[i] ?? rng.pick(TRAIT_IDS);
    if (slots.length < gt.maxSlots) slots.push(rng.pick(TRAIT_IDS));
    if (g.rarity < RARITY_DARK_MATTER) newRarity = g.rarity + 1;
    else if (g.rarity === RARITY_DARK_MATTER && rng.chance(gt.chippyUpgradeChance)) newRarity = RARITY_CHIPPY;
  }
  return { slots, rolls, feature, newRarity };
}

export function applySpin(g: Gear, r: SpinResult): void {
  g.slots = r.slots.slice();
  g.rolls = { ...r.rolls };
  while (g.lockSlots.length < g.slots.length) g.lockSlots.push(false);
  if (r.feature) {
    g.featureLevel += 1;
    g.rarity = r.newRarity;
    g.durability = GEAR_TUNING.maxDurability;
  }
}
