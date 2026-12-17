// Weapon bases and traits. All balance numbers live here.
// Each base is built to PLAY differently, not just have different numbers.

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
  // --- what makes it different
  pierce?: number; // enemies a bullet passes through
  bounces?: number; // wall bounces
  knockback?: number; // how hard a hit shoves the enemy back
  critBonus?: number;
  burst?: { count: number; gap: number }; // one trigger pull fires several rounds
  bloom?: { perShot: number; max: number; recover: number }; // spread that grows while you hold the trigger
  explode?: { radius: number }; // the round blows up where it lands
  charge?: { time: number; minMult: number }; // hold to charge, release to fire
  bulletRadius?: number;
}

export const WEAPON_BASES: Record<string, WeaponBase> = {
  pistol: {
    id: 'pistol', name: 'Pistol', blurb: 'Steady, accurate, quick to reload. Extra crit chance.',
    damage: 13, fireRate: 4.5, magSize: 12, reloadTime: 1.0, pellets: 1, spread: 0.03, bulletSpeed: 760, range: 1.0, startReserve: 144, dropWeight: 4, critBonus: 0.1,
  },
  revolver: {
    id: 'revolver', name: 'Revolver', blurb: 'Slow heavy rounds that punch through one enemy and shove them back.',
    damage: 34, fireRate: 1.7, magSize: 6, reloadTime: 1.6, pellets: 1, spread: 0.01, bulletSpeed: 900, range: 1.0, startReserve: 54, dropWeight: 3, pierce: 1, knockback: 160,
  },
  smg: {
    id: 'smg', name: 'SMG', blurb: 'Bullet hose. Short range, and it gets wilder the longer you hold the trigger.',
    damage: 6, fireRate: 12, magSize: 32, reloadTime: 1.5, pellets: 1, spread: 0.04, bulletSpeed: 700, range: 0.55, startReserve: 256, dropWeight: 3, bloom: { perShot: 0.022, max: 0.3, recover: 0.5 },
  },
  shotgun: {
    id: 'shotgun', name: 'Shotgun', blurb: 'Seven pellets. Brutal up close with a big shove, useless far away.',
    damage: 8, fireRate: 1.3, magSize: 5, reloadTime: 1.9, pellets: 7, spread: 0.34, bulletSpeed: 640, range: 0.33, startReserve: 40, dropWeight: 3, knockback: 90,
  },
  rifle: {
    id: 'rifle', name: 'Burst Rifle', blurb: 'Each pull fires a tight three-round burst. Long range.',
    damage: 11, fireRate: 1.9, magSize: 24, reloadTime: 1.7, pellets: 1, spread: 0.012, bulletSpeed: 1000, range: 1.2, startReserve: 144, dropWeight: 3, burst: { count: 3, gap: 0.07 },
  },
  launcher: {
    id: 'launcher', name: 'Chip Cannon', blurb: 'Lobs a slow round that explodes and hits everything nearby.',
    damage: 38, fireRate: 0.9, magSize: 3, reloadTime: 2.2, pellets: 1, spread: 0.02, bulletSpeed: 430, range: 0.85, startReserve: 21, dropWeight: 2, explode: { radius: 84 }, bulletRadius: 7,
  },
  cards: {
    id: 'cards', name: 'Card Shooter', blurb: 'Razor cards that bounce off walls twice and cut through one enemy.',
    damage: 9, fireRate: 5.5, magSize: 20, reloadTime: 1.3, pellets: 1, spread: 0.09, bulletSpeed: 560, range: 1.7, startReserve: 160, dropWeight: 2, bounces: 2, pierce: 1,
  },
  rail: {
    id: 'rail', name: 'Neon Rail', blurb: 'HOLD to charge, RELEASE to fire a bolt through everything in its path.',
    damage: 75, fireRate: 1.4, magSize: 4, reloadTime: 2.0, pellets: 1, spread: 0, bulletSpeed: 1700, range: 0.6, startReserve: 28, dropWeight: 2, pierce: 99, charge: { time: 0.8, minMult: 0.25 }, bulletRadius: 7,
  },
};

export interface TraitDef {
  id: string;
  name: string;
  symbol: string; // short text shown on the slot reel
  desc: string;
  color: number;
}

// What each trait does is applied in src/sim/gear.ts (effectiveStats) and src/sim/sim.ts.
export const TRAITS: Record<string, TraitDef> = {
  highroller: { id: 'highroller', name: 'High Roller', symbol: '$$$', desc: '+20% damage', color: 0xffd23e },
  hotstreak: { id: 'hotstreak', name: 'Hot Streak', symbol: 'HOT', desc: '+20% fire rate', color: 0xff6a2e },
  deeppockets: { id: 'deeppockets', name: 'Deep Pockets', symbol: 'MAG', desc: '+40% magazine', color: 0x6ac8ff },
  quickhands: { id: 'quickhands', name: 'Quick Hands', symbol: 'QCK', desc: '-25% reload time', color: 0x9aff6a },
  lucky: { id: 'lucky', name: 'Lucky 7', symbol: '777', desc: '+15% jackpot-hit chance', color: 0xff3b3b },
  piercing: { id: 'piercing', name: 'Piercing', symbol: '>>>', desc: 'bullets go through 1 more enemy', color: 0xffffff },
  ricochet: { id: 'ricochet', name: 'Ricochet', symbol: '<^>', desc: 'bullets bounce off walls once more', color: 0xc08cff },
  vampire: { id: 'vampire', name: 'Bloodsucker', symbol: 'VMP', desc: 'heal a little on every hit', color: 0xd4305a },
  chipmagnet: { id: 'chipmagnet', name: 'Chip Magnet', symbol: 'CHP', desc: '+25% chips from kills', color: 0x35d455 },
  sturdy: { id: 'sturdy', name: 'Sturdy', symbol: 'STR', desc: 'wears out half as fast', color: 0xa0a0b0 },
};

export const TRAIT_IDS = Object.keys(TRAITS);

export const TRAIT_TUNING = {
  highrollerDamage: 0.2,
  hotstreakFireRate: 0.2,
  deeppocketsMag: 0.4,
  quickhandsReload: 0.25,
  luckyCrit: 0.15,
  vampireHeal: 0.4,
  chipmagnetBonus: 0.25,
  sturdyWear: 0.5,
};

export const GEAR_TUNING = {
  maxDurability: 100,
  wearPerShot: 0.06, // per trigger pull, scaled so every gun lasts about the same number of magazines
  brokenDamageMult: 0.5,
  maxSlots: 6,
  // stat "lines" are re-rolled between these when the gear slot machine spins
  rollMin: 0.85,
  rollMax: 1.3,
  rollSkew: 1.5, // higher = high rolls are rarer
  blankReelChance: 0.15,
  featureChance: 0.06,
  featureDecay: 0.75, // each feature a gun already has makes the next one this much less likely
  featureStatBonus: 0.1, // +10% all stats per feature
  chippyUpgradeChance: 0.1, // Dark Matter -> Chippy on a feature
  baseSpinCost: 50,
  lockCostMult: 1.5, // each locked reel or line multiplies the spin price by this
  spinTime: 1.8, // seconds the reels spin
};

// The stat lines shown on the gear slot machine
export const STAT_LINES = ['damage', 'fireRate', 'magSize', 'reloadTime'] as const;
export type StatLine = (typeof STAT_LINES)[number];
