// Guns. A gun is a FRAME (how it basically shoots) plus PARTS (barrel, trigger, magazine, ammo)
// and up to two ATTACHMENTS. Parts have their own rarity, and the interesting ones change how the gun behaves.
// All balance numbers live here.

export interface WeaponBase {
  id: string;
  name: string;
  blurb: string; // one line on how it plays
  damage: number; // per bullet
  fireRate: number; // shots (or bursts) per second
  magSize: number;
  reloadTime: number; // seconds
  pellets: number; // bullets per shot
  spread: number; // radians of random spread
  bulletSpeed: number;
  range: number; // seconds a bullet flies before it fizzles
  startReserve: number; // spare ammo a fresh one comes with
  dropWeight: number;
  shotCount: number; // how much one trigger pull counts in the 21 Club (fast guns count less per shot)
  // --- what makes it different
  pierce?: number;
  bounces?: number;
  knockback?: number;
  critBonus?: number;
  burst?: { count: number; gap: number };
  bloom?: { perShot: number; max: number; recover: number }; // spread that grows while you hold the trigger
  explode?: { radius: number };
  charge?: { time: number; minMult: number }; // hold to charge, release to fire
  bulletRadius?: number;
  rehit?: number; // the round keeps cutting: seconds between hits on the same enemy
  grow?: number; // the round gets this many pixels wider per second
}

export const WEAPON_BASES: Record<string, WeaponBase> = {
  pistol: {
    id: 'pistol', name: 'Pistol', blurb: 'Steady, accurate, quick to reload. Extra crit chance.',
    damage: 14, fireRate: 4.6, magSize: 12, reloadTime: 1.0, pellets: 1, spread: 0.03, bulletSpeed: 780, range: 1.0, startReserve: 180, dropWeight: 2, shotCount: 1, critBonus: 0.1,
  },
  revolver: {
    id: 'revolver', name: 'Revolver', blurb: 'Slow heavy rounds that punch through one enemy and shove them back.',
    damage: 40, fireRate: 1.8, magSize: 6, reloadTime: 1.5, pellets: 1, spread: 0.01, bulletSpeed: 920, range: 1.0, startReserve: 72, dropWeight: 3, shotCount: 1, pierce: 1, knockback: 160,
  },
  smg: {
    id: 'smg', name: 'SMG', blurb: 'Bullet hose. Short range, and it gets wilder the longer you hold the trigger.',
    damage: 6.5, fireRate: 12, magSize: 34, reloadTime: 1.4, pellets: 1, spread: 0.04, bulletSpeed: 720, range: 0.58, startReserve: 340, dropWeight: 3, shotCount: 0.34, bloom: { perShot: 0.022, max: 0.3, recover: 0.5 },
  },
  shotgun: {
    id: 'shotgun', name: 'Shotgun', blurb: 'Seven pellets. Brutal up close with a big shove, useless far away.',
    damage: 9, fireRate: 1.35, magSize: 5, reloadTime: 1.8, pellets: 7, spread: 0.32, bulletSpeed: 660, range: 0.36, startReserve: 50, dropWeight: 3, shotCount: 1, knockback: 90,
  },
  rifle: {
    id: 'rifle', name: 'Burst Rifle', blurb: 'Each pull fires a tight three-round burst. Long range.',
    damage: 12, fireRate: 2.0, magSize: 24, reloadTime: 1.6, pellets: 1, spread: 0.012, bulletSpeed: 1000, range: 1.2, startReserve: 192, dropWeight: 3, shotCount: 0.5, burst: { count: 3, gap: 0.07 },
  },
  launcher: {
    id: 'launcher', name: 'Chip Cannon', blurb: 'Lobs a slow round that explodes and hits everything nearby.',
    damage: 42, fireRate: 1.0, magSize: 4, reloadTime: 2.0, pellets: 1, spread: 0.02, bulletSpeed: 450, range: 0.85, startReserve: 36, dropWeight: 2.5, shotCount: 1, explode: { radius: 88 }, bulletRadius: 7,
  },
  cards: {
    id: 'cards', name: 'Card Shooter', blurb: 'Razor cards that bounce off walls twice and cut through one enemy.',
    damage: 10, fireRate: 5.5, magSize: 20, reloadTime: 1.2, pellets: 1, spread: 0.09, bulletSpeed: 580, range: 1.7, startReserve: 220, dropWeight: 2.5, shotCount: 0.6, bounces: 2, pierce: 1,
  },
  rail: {
    id: 'rail', name: 'Neon Rail', blurb: 'HOLD to charge, RELEASE to fire a bolt through everything in its path.',
    damage: 84, fireRate: 1.5, magSize: 4, reloadTime: 1.8, pellets: 1, spread: 0, bulletSpeed: 1700, range: 0.6, startReserve: 40, dropWeight: 2, shotCount: 1, pierce: 99, charge: { time: 0.75, minMult: 0.25 }, bulletRadius: 7,
  },
  saw: {
    id: 'saw', name: 'Roulette Ripper', blurb: 'Fires a slow spinning roulette wheel that bounces around and keeps cutting.',
    damage: 13, fireRate: 1.15, magSize: 4, reloadTime: 1.9, pellets: 1, spread: 0.02, bulletSpeed: 300, range: 2.4, startReserve: 40, dropWeight: 2, shotCount: 1, pierce: 99, bounces: 4, rehit: 0.2, bulletRadius: 13,
  },
  bubbly: {
    id: 'bubbly', name: 'Champagne Sprayer', blurb: 'A roaring short-range spray that soaks everything in front of you and pushes it back.',
    damage: 3.6, fireRate: 18, magSize: 64, reloadTime: 1.5, pellets: 1, spread: 0.2, bulletSpeed: 480, range: 0.46, startReserve: 640, dropWeight: 2, shotCount: 0.12, pierce: 2, knockback: 12, bulletRadius: 8,
  },
  mic: {
    id: 'mic', name: 'Karaoke Mic', blurb: 'Belts out a wall of sound that widens as it travels and hits the whole crowd.',
    damage: 24, fireRate: 2.3, magSize: 10, reloadTime: 1.3, pellets: 1, spread: 0.02, bulletSpeed: 440, range: 0.62, startReserve: 110, dropWeight: 2, shotCount: 1, pierce: 99, knockback: 60, bulletRadius: 12, grow: 60,
  },
  // Only on the rollercoaster: never dropped, never runs out.
  blaster: {
    id: 'blaster', name: 'Carnival Blaster', blurb: 'Bolted to the cart. Never runs dry.',
    damage: 30, fireRate: 8, magSize: 9999, reloadTime: 0.1, pellets: 1, spread: 0.015, bulletSpeed: 1300, range: 0.8, startReserve: 0, dropWeight: 0, shotCount: 1, bulletRadius: 7,
  },
};

// ------------------------------------------------------------------ the numbers a gun fights with

export interface EffectiveStats {
  damage: number; fireRate: number; magSize: number; reloadTime: number;
  pellets: number; spread: number; bulletSpeed: number; range: number;
  knockback: number; bulletRadius: number; explodeRadius: number;
  critBonus: number; critDamage: number; // added to the base crit multiplier
  pierce: number; bounces: number;
  vampire: number; chipBonus: number; wearMult: number; broken: boolean;
  // behaviour changers
  homing: number; boomerang: boolean; bounceDamage: number;
  double: number; // chance of a free second shot
  every7: number; // every 7th shot is multiplied by this (0 = off)
  lastShot: number; // the last round in the magazine is multiplied by this (0 = off)
  firstShot: number; // the first round after a reload is multiplied by this (0 = off)
  streak: number; // fire rate gained per hit in a row
  coinOp: number; // extra damage for one chip a shot
  refill: number; // share of the magazine refilled by a kill
  reloadHeal: number; reloadBlast: number;
  burn: number; chill: number; shock: number; mark: number; glitter: number; chipShot: number; // on-hit effects
  dashHit: number; parryBonus: number; croupier: number; gamble: number; luck: number;
}

// ------------------------------------------------------------------ parts

export const PART_SLOTS = ['barrel', 'trigger', 'mag', 'ammo', 'extra', 'extra'] as const;
export const SLOT_NAMES = ['BARREL', 'TRIGGER', 'MAGAZINE', 'AMMO', 'EXTRA', 'EXTRA'];
export const CORE_PARTS = 4; // the first four are always there; the rest are attachment slots you unlock
export type PartKind = (typeof PART_SLOTS)[number];

export interface PartDef {
  id: string;
  kind: PartKind;
  name: string;
  icon: string; // picture key (icon_<name>)
  color: number;
  desc: (p: number) => string; // p = power, which grows with the part's rarity
  minRarity?: number;
  weight?: number;
  special?: boolean; // changes how the gun behaves (shown with a star)
  apply: (s: EffectiveStats, p: number, rarity: number) => void;
}

/** How strong a part is for its rarity: 1.0 at Grey, about 3.1 at Dark Matter. */
export const partPower = (rarity: number) => 1 + Math.min(rarity, 7) * 0.3;
const pc = (x: number) => `${Math.round(x * 100)}%`;

const defs: PartDef[] = [
  // ---- barrels
  { id: 'b_std', kind: 'barrel', name: 'Factory Barrel', icon: 'barrel', color: 0xb0b0c0, weight: 1.2, desc: (p) => `+${pc(0.1 * p)} damage`, apply: (s, p) => { s.damage *= 1 + 0.1 * p; } },
  { id: 'b_long', kind: 'barrel', name: 'Long Shot', icon: 'long', color: 0x6ac8ff, desc: (p) => `+${pc(0.14 * p)} damage, +40% range`, apply: (s, p) => { s.damage *= 1 + 0.14 * p; s.range *= 1.4; s.fireRate *= 0.95; } },
  { id: 'b_split', kind: 'barrel', name: 'Split Pair', icon: 'split', color: 0xff9a2e, special: true, desc: (p) => `+${p >= 2.2 ? 2 : 1} bullet${p >= 2.2 ? 's' : ''} per shot`, apply: (s, p) => { const n = p >= 2.2 ? 2 : 1, before = s.pellets; s.pellets += n * (before > 3 ? 2 : 1); s.spread += 0.07; s.damage *= (before / s.pellets) * (1.3 + 0.12 * p); } },
  { id: 'b_drill', kind: 'barrel', name: 'Corkscrew', icon: 'drill', color: 0xe8e8f0, desc: (p) => `goes through ${p >= 2 ? 3 : 2} more enemies, +${pc(0.06 * p)} damage`, apply: (s, p) => { s.pierce += p >= 2 ? 3 : 2; s.damage *= 1 + 0.06 * p; } },
  { id: 'b_rubber', kind: 'barrel', name: 'Bank Shot', icon: 'bounce', color: 0xc08cff, special: true, desc: (p) => `bounces off walls twice, +${pc(0.3 * p)} damage after a bounce`, apply: (s, p) => { s.bounces += 2; s.range *= 1.35; s.bounceDamage += 0.3 * p; } },
  { id: 'b_boomer', kind: 'barrel', name: 'Buyer\'s Remorse', icon: 'boomer', color: 0x35d455, minRarity: 2, special: true, desc: (p) => `shots fly out, then come BACK. +${pc(0.05 * p)} damage`, apply: (s, p) => { s.boomerang = true; s.pierce += 2; s.damage *= 1 + 0.05 * p; } },
  { id: 'b_fat', kind: 'barrel', name: 'Big Blind', icon: 'fat', color: 0xffd23e, minRarity: 1, desc: (p) => `huge slow shots, +${pc(0.22 * p)} damage`, apply: (s, p) => { s.bulletRadius *= 2; s.damage *= 1 + 0.22 * p; s.bulletSpeed *= 0.75; s.range *= 1.2; s.knockback += 40; } },
  { id: 'b_bomb', kind: 'barrel', name: 'Party Popper', icon: 'bomb', color: 0xff5ad1, minRarity: 3, special: true, desc: (p) => `every shot EXPLODES (+${pc(0.04 * p)} damage)`, apply: (s, p) => { s.explodeRadius = Math.max(s.explodeRadius * 1.35, 50); s.damage *= 0.85 + 0.04 * p; } },
  { id: 'b_homing', kind: 'barrel', name: 'Marked Deck', icon: 'homing', color: 0x2ee6d6, minRarity: 2, special: true, desc: (p) => `shots steer toward enemies, +${pc(0.05 * p)} damage`, apply: (s, p) => { s.homing = 3 + p; s.range *= 1.25; s.damage *= 1 + 0.05 * p; } },
  // ---- triggers
  { id: 't_std', kind: 'trigger', name: 'Factory Trigger', icon: 'trigger', color: 0xb0b0c0, weight: 1.2, desc: (p) => `+${pc(0.08 * p)} fire rate`, apply: (s, p) => { s.fireRate *= 1 + 0.08 * p; } },
  { id: 't_hair', kind: 'trigger', name: 'Itchy Finger', icon: 'fast', color: 0xff6a2e, desc: (p) => `+${pc(0.15 * p)} fire rate, a bit wilder`, apply: (s, p) => { s.fireRate *= 1 + 0.15 * p; s.spread += 0.035; } },
  { id: 't_heavy', kind: 'trigger', name: 'Heavy Hand', icon: 'fist', color: 0xff3b3b, desc: (p) => `+${pc(0.24 * p)} damage, slower`, apply: (s, p) => { s.damage *= 1 + 0.24 * p; s.fireRate *= 0.88; } },
  { id: 't_double', kind: 'trigger', name: 'Double Down', icon: 'double', color: 0x35d455, desc: (p) => `${pc(Math.min(0.75, 0.17 * p))} chance to fire a free extra shot`, special: true, apply: (s, p) => { s.double += Math.min(0.75, 0.17 * p); } },
  { id: 't_seven', kind: 'trigger', name: 'Lucky Seven', icon: 'seven', color: 0xff3b3b, minRarity: 1, special: true, desc: (p) => `every 7th shot hits for x${(2.5 + p).toFixed(1)}`, apply: (s, p) => { s.every7 = 2.5 + p; } },
  { id: 't_allin', kind: 'trigger', name: 'All-In', icon: 'allin', color: 0xffd23e, minRarity: 1, special: true, desc: (p) => `the LAST round in the magazine hits for x${(2 + p * 0.9).toFixed(1)}`, apply: (s, p) => { s.lastShot = 2 + p * 0.9; } },
  { id: 't_streak', kind: 'trigger', name: 'Hot Streak', icon: 'flame', color: 0xff9a2e, minRarity: 1, special: true, desc: (p) => `hits in a row speed it up (to +${pc(0.3 * p)})`, apply: (s, p) => { s.streak += 0.03 * p; } },
  { id: 't_coin', kind: 'trigger', name: 'Coin-Op', icon: 'coin', color: 0xffd23e, minRarity: 2, special: true, desc: (p) => `each shot eats a chip for +${pc(0.33 * p)} damage`, apply: (s, p) => { s.coinOp = 0.33 * p; } },
  // ---- magazines
  { id: 'm_std', kind: 'mag', name: 'Factory Mag', icon: 'mag', color: 0xb0b0c0, weight: 1.2, desc: (p) => `+${pc(0.15 * p)} magazine`, apply: (s, p) => { s.magSize *= 1 + 0.15 * p; } },
  { id: 'm_ext', kind: 'mag', name: 'Deep Pockets', icon: 'pockets', color: 0x6ac8ff, desc: (p) => `+${pc(0.38 * p)} magazine`, apply: (s, p) => { s.magSize *= 1 + 0.38 * p; s.reloadTime *= 1.08; } },
  { id: 'm_quick', kind: 'mag', name: 'Quick Hands', icon: 'hands', color: 0x9aff6a, desc: (p) => `-${pc(1 - 1 / (1 + 0.24 * p))} reload time`, apply: (s, p) => { s.reloadTime /= 1 + 0.24 * p; } },
  { id: 'm_buffet', kind: 'mag', name: 'Bottomless Buffet', icon: 'plate', color: 0xff9a2e, minRarity: 1, special: true, desc: (p) => `a kill refills ${pc(Math.min(1, 0.22 * p))} of the magazine`, apply: (s, p) => { s.refill += Math.min(1, 0.22 * p); } },
  { id: 'm_ace', kind: 'mag', name: 'Ace in the Hole', icon: 'ace', color: 0xf6f0e0, special: true, desc: (p) => `the FIRST round after a reload hits for x${(1.6 + p * 0.7).toFixed(1)}`, apply: (s, p) => { s.firstShot = 1.6 + p * 0.7; } },
  { id: 'm_blood', kind: 'mag', name: 'Blood Bank', icon: 'blood', color: 0xd4305a, minRarity: 1, desc: (p) => `reloading an empty gun heals ${Math.round(1.6 * p)} HP`, apply: (s, p) => { s.reloadHeal += 1.6 * p; } },
  { id: 'm_pop', kind: 'mag', name: 'Bottle Service', icon: 'bottle', color: 0x5af0ff, minRarity: 2, special: true, desc: (p) => `reloading an empty gun sets off a blast around you (x${(1.4 * p).toFixed(1)})`, apply: (s, p) => { s.reloadBlast += 1.4 * p; } },
  // ---- ammo
  { id: 'a_std', kind: 'ammo', name: 'House Rounds', icon: 'bullet', color: 0xb0b0c0, weight: 1.2, desc: (p) => `+${pc(0.08 * p)} damage`, apply: (s, p) => { s.damage *= 1 + 0.08 * p; } },
  { id: 'a_fire', kind: 'ammo', name: 'Hot Sauce', icon: 'sauce', color: 0xff5a2e, special: true, desc: (p) => `sets enemies ON FIRE (${pc(0.3 * p)} of the hit as burn)`, apply: (s, p) => { s.burn += 0.3 * p; } },
  { id: 'a_ice', kind: 'ammo', name: 'On the Rocks', icon: 'ice', color: 0x9ae8ff, special: true, desc: (p) => `chills enemies; enough hits FREEZE them (${pc(0.09 * p)})`, apply: (s, p) => { s.chill += 0.09 * p; s.damage *= 1.03; } },
  { id: 'a_shock', kind: 'ammo', name: 'Neon Rounds', icon: 'bolt', color: 0x2ee6d6, minRarity: 1, special: true, desc: (p) => `lightning jumps to ${Math.floor(1 + p)} more enemies`, apply: (s, p) => { s.shock += 0.16 * p; } },
  { id: 'a_blood', kind: 'ammo', name: 'Bloodsuckers', icon: 'blood', color: 0xd4305a, minRarity: 1, desc: (p) => `heals you for ${(0.9 * p).toFixed(1)}% of the damage you deal`, apply: (s, p) => { s.vampire += 0.009 * p; } },
  { id: 'a_chip', kind: 'ammo', name: 'Chip Shot', icon: 'chip', color: 0x35d455, special: true, desc: (p) => `hits knock chips out of people (${pc(0.1 * p)} chance)`, apply: (s, p) => { s.chipShot += 0.1 * p; s.damage *= 1.04; } },
  { id: 'a_mark', kind: 'ammo', name: 'Marked Cards', icon: 'eye', color: 0xc08cff, minRarity: 1, special: true, desc: (p) => `marks what it hits: marked enemies take +${pc(0.09 * p)}`, apply: (s, p) => { s.mark += 0.09 * p; } },
  { id: 'a_glitter', kind: 'ammo', name: 'Glitter Bombs', icon: 'glitter', color: 0xff5ad1, minRarity: 2, special: true, desc: (p) => `anyone you kill bursts into ${Math.round(4 + p * 1.5)} glitter shards`, apply: (s, p) => { s.glitter += 0.55 * p; } },
  // ---- extras (attachments)
  { id: 'x_laser', kind: 'extra', name: 'Laser Sight', icon: 'laser', color: 0xff3b3b, desc: (p) => `+${pc(0.07 * p)} crit chance`, apply: (s, p) => { s.critBonus += 0.07 * p; } },
  { id: 'x_scope', kind: 'extra', name: 'Opera Glasses', icon: 'scope', color: 0x6ac8ff, desc: (p) => `+${pc(0.3 * p)} crit damage, +20% range`, apply: (s, p) => { s.critDamage += 0.3 * p; s.range *= 1.2; } },
  { id: 'x_magnet', kind: 'extra', name: 'Tip Cup', icon: 'tips', color: 0x35d455, desc: (p) => `+${pc(0.14 * p)} chips from kills`, apply: (s, p) => { s.chipBonus += 0.14 * p; } },
  { id: 'x_knife', kind: 'extra', name: 'Steak Knife', icon: 'knife', color: 0xe8e8f0, special: true, desc: (p) => `DASH through enemies to cut them (x${(1.3 * p).toFixed(1)} of a shot)`, apply: (s, p) => { s.dashHit += 1.3 * p; } },
  { id: 'x_mirror', kind: 'extra', name: 'Compact Mirror', icon: 'mirror', color: 0xf0d0ff, special: true, desc: (p) => `parried shots hit +${pc(0.4 * p)} harder, longer parry`, apply: (s, p) => { s.parryBonus += 0.4 * p; } },
  { id: 'x_bot', kind: 'extra', name: 'Lil\' Croupier', icon: 'bot', color: 0xffd23e, minRarity: 2, special: true, desc: (p) => `a tiny robot deals out shots at ${pc(0.2 * p)} damage`, apply: (s, p) => { s.croupier += 0.2 * p; } },
  { id: 'x_dice', kind: 'extra', name: 'Fuzzy Dice', icon: 'dice', color: 0xff5ad1, special: true, desc: (p) => `every shot rolls x0.6 to x${(1.7 + 0.25 * p).toFixed(1)} damage`, apply: (s, p) => { s.gamble = 1.7 + 0.25 * p; } },
  { id: 'x_tape', kind: 'extra', name: 'Duct Tape', icon: 'tape', color: 0xa0a0b0, desc: (p) => `wears out ${pc(1 - 0.5 / p)} slower, +${pc(0.05 * p)} damage`, apply: (s, p) => { s.wearMult *= 0.5 / p; s.damage *= 1 + 0.05 * p; } },
];

export const PARTS: Record<string, PartDef> = Object.fromEntries(defs.map((d) => [d.id, d]));
export const PARTS_BY_KIND: Record<string, PartDef[]> = {};
for (const d of defs) (PARTS_BY_KIND[d.kind] ??= []).push(d);

export const GEAR_TUNING = {
  maxDurability: 100,
  wearPerShot: 0.05, // per trigger pull, scaled so every gun lasts about the same number of magazines
  brokenDamageMult: 0.5,
  featureStatBonus: 0.08, // each FEATURE a gun has had: this much more damage, for good
};
