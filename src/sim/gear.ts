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
  return { id, baseId, rarity, slots, rolls, featureLevel: 0, durability: GEAR_TUNING.maxDurability };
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
    critBonus: t.luckyCrit * countTrait(g, 'lucky'),
    pierce: countTrait(g, 'piercing'),
    bounces: countTrait(g, 'ricochet'),
    vampire: t.vampireHeal * countTrait(g, 'vampire'),
    chipBonus: t.chipmagnetBonus * countTrait(g, 'chipmagnet'),
    wearMult: Math.pow(t.sturdyWear, countTrait(g, 'sturdy')),
    broken,
  };
}

export function spinCost(g: Gear): number {
  return Math.round(GEAR_TUNING.baseSpinCost * RARITIES[g.rarity].spinCostMult);
}

// D25 / D26 — work out what a spin of the gear slot machine lands on.
export function rollSpin(g: Gear, rng: Rng, forceFeature = false): SpinResult {
  const gt = GEAR_TUNING;
  const slots: (string | null)[] = g.slots.map(() => (rng.chance(gt.blankReelChance) ? null : rng.pick(TRAIT_IDS)));
  const rolls = {} as Record<StatLine, number>;
  for (const s of STAT_LINES) rolls[s] = rollLine(rng);
  const feature = forceFeature || rng.chance(gt.featureChance);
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
  if (r.feature) {
    g.featureLevel += 1;
    g.rarity = r.newRarity;
    g.durability = GEAR_TUNING.maxDurability;
  }
}
