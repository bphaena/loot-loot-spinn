// Gear: a gun is a frame plus parts (D24-D26 and the "weapons made of parts" update).

import { PLAYER } from '../data/balance';
import { RARITIES, RARITY_CHIPPY, RARITY_DARK_MATTER, TIER_ROLL } from '../data/rarities';
import { CORE_PARTS, GEAR_TUNING, PARTS, PARTS_BY_KIND, PART_SLOTS, partPower, WEAPON_BASES, type EffectiveStats } from '../data/weapons';
import type { Rng } from './rng';
import type { Gear, Part } from './types';

export type { EffectiveStats } from '../data/weapons';

/** The rarity a roll lands on. `bonus` nudges the average up (bigger bets, luck); the floor sets most of it. */
export function rollTier(rng: Rng, floorIndex: number, bonus = 0): number {
  const t = TIER_ROLL;
  // two dice instead of one: most rolls land near the average
  const wobble = (rng.next() + rng.next() - 1) * t.spread;
  const spike = rng.chance(t.spikeChance) ? t.spikeSize : 0;
  const r = Math.max(0, Math.min(t.max, Math.round(t.base + t.perFloor * floorIndex + bonus + wobble + spike)));
  return r === RARITY_DARK_MATTER && rng.chance(t.chippyChance) ? RARITY_CHIPPY : r;
}

export function rollPart(rng: Rng, slot: number, rarity: number, avoid?: string): Part {
  const kind = PART_SLOTS[slot];
  const pool = PARTS_BY_KIND[kind].filter((d) => (d.minRarity ?? 0) <= rarity && d.id !== avoid);
  // the plain factory parts fade out as rarity rises
  return { id: rng.weighted(pool, (d) => (d.weight ? Math.max(0.05, d.weight - rarity * 0.3) : 1)).id, rarity };
}

export function gunRarity(parts: (Part | null)[]): number {
  let sum = 0, chippy = 0;
  for (let i = 0; i < CORE_PARTS; i++) { const r = parts[i]?.rarity ?? 0; sum += Math.min(r, RARITY_DARK_MATTER); if (r === RARITY_CHIPPY) chippy++; }
  const avg = Math.round(sum / CORE_PARTS);
  return avg >= RARITY_DARK_MATTER && chippy > 0 ? RARITY_CHIPPY : avg;
}
export function refreshGear(g: Gear): void { g.rarity = gunRarity(g.parts); while (g.locks.length < g.parts.length) g.locks.push(false); }

const PLAIN = ['b_std', 't_std', 'm_std', 'a_std'];
export function makeGear(id: number, baseId: string, rarity: number, rng?: Rng): Gear {
  // the starting pistol is all factory parts; anything found has real ones
  const parts: (Part | null)[] = PLAIN.map((pid, i) => (rng ? rollPart(rng, i, Math.max(0, Math.min(RARITY_CHIPPY, rarity + (rng.chance(0.3) ? rng.pick([-1, 1]) : 0)))) : { id: pid, rarity }));
  if (rng && rarity >= 2 && rng.chance(0.35)) parts.push(rollPart(rng, CORE_PARTS, rarity));
  const g: Gear = { id, baseId, rarity, parts, locks: parts.map(() => false), featureLevel: 0, durability: GEAR_TUNING.maxDurability, mag: 0, reserve: WEAPON_BASES[baseId].startReserve };
  refreshGear(g);
  g.mag = effectiveStats(g).magSize;
  return g;
}

export function rollGear(id: number, rng: Rng, rarity: number, not: string[] = []): Gear {
  const pool = Object.values(WEAPON_BASES).filter((b) => b.dropWeight > 0 && !not.includes(b.id));
  return makeGear(id, rng.weighted(pool, (b) => b.dropWeight).id, rarity, rng);
}

export function gearName(g: Gear): string {
  return `${RARITIES[g.rarity].name} ${WEAPON_BASES[g.baseId].name}`;
}

/** The numbers the gun itself fights with: frame x rarity x parts x features. Charms are added in charms.ts. */
export function effectiveStats(g: Gear): EffectiveStats {
  const b = WEAPON_BASES[g.baseId];
  const s: EffectiveStats = {
    damage: b.damage * RARITIES[g.rarity].statMult * (1 + g.featureLevel * GEAR_TUNING.featureStatBonus),
    fireRate: b.fireRate, magSize: b.magSize, reloadTime: b.reloadTime,
    pellets: b.pellets, spread: b.spread, bulletSpeed: b.bulletSpeed, range: b.range,
    knockback: b.knockback ?? 0, bulletRadius: b.bulletRadius ?? 4, explodeRadius: b.explode?.radius ?? 0,
    critBonus: b.critBonus ?? 0, critDamage: 0, pierce: b.pierce ?? 0, bounces: b.bounces ?? 0,
    vampire: 0, chipBonus: 0, wearMult: 1, broken: g.durability <= 0,
    homing: 0, boomerang: false, bounceDamage: 0, double: 0, every7: 0, lastShot: 0, firstShot: 0, streak: 0, coinOp: 0,
    refill: 0, reloadHeal: 0, reloadBlast: 0, burn: 0, chill: 0, shock: 0, mark: 0, glitter: 0, chipShot: 0,
    dashHit: 0, parryBonus: 0, croupier: 0, gamble: 0, luck: 0,
  };
  for (const p of g.parts) if (p) PARTS[p.id].apply(s, partPower(p.rarity), p.rarity);
  s.magSize = Math.max(1, Math.round(s.magSize));
  if (s.broken) s.damage *= GEAR_TUNING.brokenDamageMult;
  return s;
}

/** A rough single number for how strong a gun is, for the "is this better?" arrow. */
export function gunPower(g: Gear): number {
  const s = effectiveStats(g), b = WEAPON_BASES[g.baseId];
  const shots = s.magSize, per = s.damage * s.pellets * (b.burst?.count ?? 1) * (1 + (PLAYER.baseCritChance + s.critBonus) * (PLAYER.critMult - 1 + s.critDamage)) * (b.rehit ? 3 : 1) * (s.explodeRadius ? 1.25 : 1);
  const cycle = (shots / (b.burst?.count ?? 1)) * (1 / s.fireRate + (b.charge?.time ?? 0)) + s.reloadTime;
  const extra = 1 + s.double + (s.every7 ? (s.every7 - 1) / 7 : 0) + (s.lastShot ? (s.lastShot - 1) / shots : 0) + (s.firstShot ? (s.firstShot - 1) / shots : 0) + s.burn + s.shock * 0.7 + s.mark * 0.6 + s.streak * 5 + s.coinOp + s.croupier + (s.gamble ? (0.6 + s.gamble) / 2 - 1 : 0) + s.bounceDamage * 0.3;
  return ((shots / (b.burst?.count ?? 1)) * per * extra) / cycle;
}
