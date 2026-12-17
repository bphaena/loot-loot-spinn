// Weapon bases and traits. All balance numbers live here.

export interface WeaponBase {
  id: string;
  name: string;
  damage: number; // per bullet
  fireRate: number; // shots per second
  magSize: number;
  reloadTime: number; // seconds
  pellets: number; // bullets per shot
  spread: number; // radians of random spread
  bulletSpeed: number;
  startReserve: number; // spare ammo a fresh one comes with
  dropWeight: number;
}

export const WEAPON_BASES: Record<string, WeaponBase> = {
  pistol: { id: 'pistol', name: 'Pistol', damage: 12, fireRate: 4, magSize: 12, reloadTime: 1.1, pellets: 1, spread: 0.04, bulletSpeed: 720, startReserve: 168, dropWeight: 4 },
  revolver: { id: 'revolver', name: 'Revolver', damage: 30, fireRate: 1.8, magSize: 6, reloadTime: 1.5, pellets: 1, spread: 0.02, bulletSpeed: 860, startReserve: 60, dropWeight: 3 },
  smg: { id: 'smg', name: 'SMG', damage: 6, fireRate: 11, magSize: 30, reloadTime: 1.6, pellets: 1, spread: 0.12, bulletSpeed: 700, startReserve: 240, dropWeight: 3 },
  shotgun: { id: 'shotgun', name: 'Shotgun', damage: 7, fireRate: 1.4, magSize: 5, reloadTime: 1.8, pellets: 6, spread: 0.32, bulletSpeed: 640, startReserve: 40, dropWeight: 2 },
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
  ricochet: { id: 'ricochet', name: 'Ricochet', symbol: '<^>', desc: 'bullets bounce off walls once', color: 0xc08cff },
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
  vampireHeal: 0.6,
  chipmagnetBonus: 0.25,
  sturdyWear: 0.5,
};

export const GEAR_TUNING = {
  maxDurability: 100,
  wearPerShot: 0.06,
  brokenDamageMult: 0.5,
  maxSlots: 6,
  // stat "lines" are re-rolled between these when the gear slot machine spins
  rollMin: 0.85,
  rollMax: 1.3,
  rollSkew: 1.5, // higher = high rolls are rarer
  blankReelChance: 0.15,
  featureChance: 0.07,
  featureStatBonus: 0.12, // +12% all stats per feature
  chippyUpgradeChance: 0.1, // Dark Matter -> Chippy on a feature
  baseSpinCost: 40,
  spinTime: 1.8, // seconds the reels spin
};

// The stat lines shown on the gear slot machine
export const STAT_LINES = ['damage', 'fireRate', 'magSize', 'reloadTime'] as const;
export type StatLine = (typeof STAT_LINES)[number];
