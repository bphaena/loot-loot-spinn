// What lucky charms do. The simple ones are added up here into one set of numbers; the ones that react to
// something (a hit, a kill, a dash) are looked up with has() where that thing happens.

import { CHARM_LIST, type CharmDef } from '../data/charms';
import { CLASSES } from '../data/classes';
import { JIMMY, PLAYER } from '../data/balance';
import { effectiveStats } from './gear';
import type { EffectiveStats } from '../data/weapons';
import type { Rng } from './rng';
import type { Player } from './types';

export const has = (p: Player, id: string): number => p.charms[id] ?? 0;

export interface CharmStats {
  damage: number; fireRate: number; speed: number; maxHp: number; crit: number; critDamage: number;
  chips: number; price: number; mag: number; reload: number; luck: number; taken: number; dashCd: number; bullet: number; free: number; vampire: number; double: number; healing: number;
}
const cache = new WeakMap<Player, { ver: number; s: CharmStats }>();

export function charmStats(p: Player): CharmStats {
  const hit = cache.get(p);
  if (hit && hit.ver === p.charmVer) return hit.s;
  const n = (id: string) => has(p, id);
  const s: CharmStats = {
    damage: (1 + 0.1 * n('penny') + 0.2 * n('neon') + 0.15 * n('vipcard') + 0.25 * n('monkey') + 0.2 * n('finger') + 0.1 * n('pass')) * Math.pow(1.7, n('contract')),
    fireRate: 1 + 0.09 * n('espresso') + 0.1 * n('monkey') + 0.45 * n('overtime'),
    speed: (1 + 0.07 * n('energy') + 0.08 * n('seatbelt')) * Math.pow(0.88, n('overtime')),
    maxHp: 18 * n('buffetplate') + 10 * n('monkey') - 25 * n('contract'),
    crit: 0.07 * n('foot') + 0.1 * n('finger'),
    critDamage: 0.35 * n('loaded') + 1.2 * n('glassdice'),
    chips: (1 + 0.14 * n('clip')) * Math.pow(2, n('habit')),
    price: Math.max(0.6, Math.pow(0.93, n('coupon')) * Math.pow(0.8, n('vipcard'))),
    mag: 1 + 0.18 * n('cargo'),
    reload: 1 + 0.13 * n('gloves'),
    luck: 0.45 * n('clover'),
    taken: Math.pow(0.94, n('mug')) * Math.pow(1.25, n('glassdice')),
    dashCd: Math.pow(0.78, n('shoes')) * Math.pow(0.5, n('seatbelt')),
    bullet: 1 + 0.3 * n('neon'),
    free: Math.min(0.2, 1 - Math.pow(0.94, n('loose')) * Math.pow(0.88, n('pass'))),
    vampire: 0.012 * n('martini'),
    double: 1 - Math.pow(0.8, n('twins')),
    healing: Math.pow(0.6, n('soulchip')),
  };
  cache.set(p, { ver: p.charmVer, s });
  return s;
}

/** The gun in your hands with your charms on top: the numbers a shot is really fired with. */
export function gunStats(p: Player): EffectiveStats {
  const s = effectiveStats(p.weapon), c = charmStats(p);
  s.magSize = Math.max(1, Math.round(s.magSize * c.mag));
  s.reloadTime /= c.reload;
  s.bulletRadius *= c.bullet;
  s.critBonus += c.crit; s.critDamage += c.critDamage;
  s.double = 1 - (1 - s.double) * (1 - c.double);
  s.vampire += c.vampire;
  s.knockback *= 1 + 0.3 * has(p, 'finger');
  return s;
}

/** Everything that multiplies damage and is not part of the gun: class, charms, and what is going on right now. */
export function damageMult(p: Player, floorIndex: number): number {
  let m = charmStats(p).damage;
  if (p.classId === 'jimmy') m *= (1 + p.buzz * JIMMY.damagePerBuzz) * (p.withdrawal ? JIMMY.withdrawalDamage : 1);
  m *= 1 + 0.005 * has(p, 'sunk') * Math.min(150, p.losses);
  if (has(p, 'ring')) m *= 1 + 0.3 * has(p, 'ring') * Math.min(1, p.chips / (1500 * (1 + 0.3 * floorIndex)));
  if (has(p, 'soulchip')) m *= 1 + 0.05 * has(p, 'soulchip') * (floorIndex + 1);
  if (p.pokerT > 0) m *= 1 + 0.35 * has(p, 'pokerface');
  if (p.moveT > 0.3) m *= 1 + 0.25 * has(p, 'photo');
  if (p.lit) m *= 1.3;
  if (p.sampleT > 0) { if (p.sample === 'strong') m *= 1.5; if (p.sample === 'weak') m *= 0.75; }
  return m;
}

export function speedMult(p: Player): number {
  let m = charmStats(p).speed;
  if (p.classId === 'jimmy') m *= (1 + p.buzz * JIMMY.speedPerBuzz) * (p.withdrawal ? JIMMY.withdrawalSpeed : 1);
  if (p.sampleT > 0 && p.sample === 'fast') m *= 1.4;
  if (p.sampleT > 0 && p.sample === 'woozy') m *= 0.8;
  return m;
}
export function fireRateMult(p: Player): number {
  let m = charmStats(p).fireRate;
  if (p.classId === 'jimmy') m *= 1 + p.buzz * JIMMY.fireRatePerBuzz;
  if (p.sampleT > 0 && p.sample === 'fast') m *= 1.25;
  return m;
}

export function refreshPlayer(p: Player): void {
  const old = p.maxHp;
  p.maxHp = Math.max(25, PLAYER.maxHp + p.bonusHp + charmStats(p).maxHp);
  if (p.maxHp > old) p.hp += p.maxHp - old;
  p.hp = Math.min(p.hp, p.maxHp);
}

export function giveCharm(p: Player, id: string, n = 1): void {
  p.charms[id] = has(p, id) + n;
  if (p.charms[id] <= 0) delete p.charms[id];
  p.charmVer++;
  refreshPlayer(p);
}

/** Three different charms of the same quality: the roll decides what kind of build you are offered, not how good it is. */
export function offerCharms(rng: Rng, tier: number, pool: CharmDef['pool'] = 'normal', n = 3): string[] {
  const from = CHARM_LIST.filter((c) => c.pool === pool && (pool !== 'normal' || c.tier === tier)).map((c) => c.id);
  const out: string[] = [];
  while (out.length < n && from.length) out.push(from.splice(Math.floor(rng.next() * from.length), 1)[0]);
  return out;
}
/** Which quality of charm a win gives. Higher floors and bigger bets lean toward the good ones. */
export function charmTier(rng: Rng, floorIndex: number, bonus = 0): number {
  const x = rng.next() + bonus * 0.22 + Math.min(floorIndex, 14) * 0.022;
  return x > 0.93 ? 3 : x > 0.5 ? 2 : 1;
}

export const charmCount = (p: Player): number => Object.values(p.charms).reduce((a, b) => a + b, 0);
export const classBane = (p: Player): string | undefined => CLASSES[p.classId]?.bane;
