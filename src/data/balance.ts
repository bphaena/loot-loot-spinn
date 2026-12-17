// All general balance numbers in one place.

export const TILE = 48; // world pixels per map tile

export const PLAYER = {
  maxHp: 100,
  speed: 190,
  radius: 13,
  hurtInvuln: 0.5,
  startChips: 500, // D23
  startWeapon: 'pistol', // D23 (grey)
  baseCritChance: 0.05,
  critMult: 2.5,
  pickupRadius: 26,
  magnetRadius: 110,
  interactRadius: 70,
};

// One overall difficulty dial. 1 = as designed. Raise or lower these to make the whole game harder or easier.
export const DIFFICULTY = {
  enemyHp: 1,
  enemyDamage: 1,
  enemySpeed: 1,
};

// Shift: a quick dash. You cannot be hurt while dashing.
export const DASH = {
  speed: 660,
  time: 0.15,
  cooldown: 0.8,
  invuln: 0.2,
};

// Space: parry. Press it just before a hit lands.
export const PARRY = {
  window: 0.2, // seconds the parry is "up" after pressing
  cooldown: 0.6, // wait after a parry that caught nothing
  radius: 46, // shots this close are caught
  successInvuln: 0.35,
  reflectSpeedMult: 1.7, // a caught shot flies back this much faster...
  reflectDamageMult: 5, // ...and hits this much harder (or at least reflectWeaponMult x your gun's damage)
  reflectWeaponMult: 2,
  stunTime: 1.7, // a parried melee attacker is stunned this long
  bossStunTime: 0.9,
  stunnedDamageTaken: 1.5, // stunned enemies take this much more damage
  counterWeaponMult: 2, // parrying a melee hit also hurts the attacker: this x your gun's damage
};

export const WEAPON_SLOTS = {
  switchTime: 0.25, // seconds before the other gun can fire
};

export const DEBUFFS = {
  slowMult: 0.6, // SLOWED: move speed
  weakMult: 0.6, // WEAKENED: damage you deal
};

// D17 — kill reward
export const KILL_REWARD = {
  heal: 2,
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
  ammoChance: 0.2,
  healthChance: 0.06,
  healthAmount: 15,
  gearChance: 0.02,
  miniBossLuck: 2, // the Groom's weapon drop is this much luckier
  bossLuck: 4, // a boss's weapon drop
  baneLuck: 6, // ...when the boss is your class's natural enemy (D27-D29: "yields him extra loot")
  baneExtraGuns: 1,
  pickupLife: 40,
  // boss rooms: if a player in the fight is out of spare ammo, an ammo box appears this often so the fight can't dead-end
  mercyAmmoEvery: 8,
  ammoBoxMags: 2,
  // With no spare ammo at all you can still reload by scrounging loose rounds: a free magazine, but this many times slower
  scroungeReloadMult: 3, // an ammo box is worth this many magazines
};

// D20 — cashier prices
export const CASHIER = {
  healthPrice: 30,
  healthAmount: 25,
  ammoPrice: 30,
  ammoMags: 3, // how many magazines of ammo one purchase gives
  repairPricePerPoint: 1,
};

// Enemies are finite: packs are placed when a floor is built and nothing respawns.
export const POPULATION = {
  packMin: 3, // enemies per pack
  packMax: 6,
  minDistFromSpawn: 850, // no pack closer than this to where you arrive
  packSpacing: 400, // packs are at least this far apart
  aggroRange: 430, // an idle enemy notices a player this close
  alertRange: 260, // ...and wakes its friends within this distance
  wanderRadius: 44,
  eliteChance: 0.2, // chance a pack member is one level higher
};

// Blackjack table (in the rest floor and the Ballers Club for now)
export const BLACKJACK = {
  bets: [5, 10, 25, 50, 100, 250, 500, 1000],
  defaultBetIdx: 2,
  blackjackPays: 1.5, // a natural 21 pays 3 to 2
  dealerStandsOn: 17,
};

// Endless mode: after the Ballers Club the ten floors repeat, harder each lap.
export const ENDLESS = {
  levelsPerLap: 8, // every enemy and boss is this many levels higher on each new lap
  luckPerLap: 0.5, // loot rolls get this much luckier per lap (1 = twice as lucky)
};

// D15 — Slick (Counter). His Space is FOCUS: a long parry ring that soaks up shots into his "count".
export const SLICK = {
  focusTime: 4, // seconds the ring lasts on its first use on a floor
  focusShrink: 0.3, // ...and each further use on the same floor lasts this much less
  focusMinTime: 1.2,
  radius: 62, // a bit wider than the normal parry (46)
  cooldown: 1.2, // wait after a Focus that caught something
  missCooldown: 5, // wait after a Focus that caught nothing
  maxCount: 40,
  meleeCount: 3, // a blocked melee hit or shockwave adds this many to the count
  chargeTime: 1, // hold this long to spend the whole count; half as long spends half
  burstRadius: 190,
  burstPerCount: 0.9, // burst damage per count = this x one shot of the gun in his hands...
  burstMinPerCount: 10, // ...but never less than this
  healPerCount: 1.5,
  heatLimit: 8, // every this many uses on one floor, security comes for him
  guards: 3,
};

// D16 — Jimmy (Addict). Kills build "buzz"; go too long without one and he crashes.
export const JIMMY = {
  damagePerBuzz: 0.012,
  fireRatePerBuzz: 0.005,
  speedPerBuzz: 0.003,
  buzzLostPerHit: 2, // every hit he takes knocks this much buzz off
  cravingTime: 20, // seconds he can go without a kill
  bossFightRate: 0.35, // the countdown runs this fast during a boss fight (1 = normal)
  withdrawalBuzzLoss: 0.5, // share of his buzz lost when withdrawal hits
  withdrawalSpeed: 0.7,
  withdrawalDamage: 0.6,
  withdrawalDamageTaken: 1.5,
};

// D14 / Q2 — Kenny
export const KENNY = {
  jackpotWindow: 3, // seconds after a kill where every hit is a jackpot hit
};
