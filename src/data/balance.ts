// All general balance numbers in one place.

export const TILE = 48; // world pixels per map tile

export const PLAYER = {
  maxHp: 100,
  speed: 190,
  radius: 13,
  jumpVelocity: 235,
  gravity: 720,
  bodyHeight: 30,
  hurtInvuln: 0.5,
  startChips: 500, // D23
  startWeapon: 'pistol', // D23 (grey)
  baseCritChance: 0.05,
  critMult: 2.5,
  pickupRadius: 26,
  magnetRadius: 110,
  interactRadius: 70,
};

// Fall damage exists from the start (D18 needs it later). A normal jump never reaches the threshold.
export const FALL = {
  safeDrop: 90,
  damagePerPixel: 0.5,
  boostedReduction: 0.5, // 50% less when the fall came from a teammate boost
};

// D17 — kill reward
export const KILL_REWARD = {
  heal: 4,
  boostTime: 4,
  speedBonus: 0.2,
  fireRateBonus: 0.25,
  maxStacks: 3,
};

// D21 — chips as a weapon. Value, colour, damage.
export const CHIP_DENOMS = [
  { value: 1, name: 'White', color: 0xf2f2f2, damage: 4 },
  { value: 5, name: 'Red', color: 0xe03a3a, damage: 9 },
  { value: 25, name: 'Green', color: 0x2fae4f, damage: 18 },
  { value: 100, name: 'Black', color: 0x2a2a33, damage: 36 },
  { value: 500, name: 'Purple', color: 0x8a3fd6, damage: 80 },
  { value: 1000, name: 'Gold', color: 0xf0b62e, damage: 130 },
];

export const CHIP_THROW = {
  speed: 560,
  cooldown: 0.3,
  chargeTime: 0.6, // hold this long for a fully wound-up throw
  windupThreshold: 0.25, // after this long the throw counts as a "wind-up" (Pit Boss can counter it)
  chargedDamageMult: 2.5,
  chargedSpeedMult: 1.4,
  chargedPierce: 2,
  range: 0.9, // seconds of flight before a missed chip lands on the floor
};

// D8 / Q5 — jackpot meter
export const JACKPOT = {
  startTarget: 100,
  targetGrowth: 1.3,
  chipPayout: 150,
  chipPayoutPerFloor: 75,
  lootLuck: 3, // jackpot loot rolls are this many times luckier
};

export const DROPS = {
  ammoChance: 0.14,
  healthChance: 0.08,
  healthAmount: 15,
  gearChance: 0.02,
  pickupLife: 40,
  // boss floors: if a player is out of spare ammo, an ammo box appears this often so the fight can't dead-end
  mercyAmmoEvery: 8,
};

// D20 — cashier prices
export const CASHIER = {
  healthPrice: 30,
  healthAmount: 25,
  ammoPrice: 30,
  ammoMags: 3, // how many magazines of ammo one purchase gives
  repairPricePerPoint: 1,
};

// Random spawns on fight floors
export const DIRECTOR = {
  firstSpawnDelay: 2,
  spawnInterval: 3.2,
  spawnIntervalMin: 1.4,
  maxAlive: 14,
  minSpawnDist: 520,
  levelEverySeconds: 50,
};

// D14 / Q2 — Kenny
export const KENNY = {
  jackpotWindow: 3, // seconds after a kill where every hit is a jackpot hit
};
