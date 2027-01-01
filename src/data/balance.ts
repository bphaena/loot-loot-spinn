// All general balance numbers in one place.

export const TILE = 48; // world pixels per map tile

export const PLAYER = {
  maxHp: 100,
  speed: 205,
  calmAfter: 1, calmSpeed: 1.8, // nobody around for this many seconds: you hurry along this much faster
  radius: 13,
  hurtInvuln: 0.5,
  startChips: 500, // D23
  startWeapon: 'pistol', // D23 (grey)
  baseCritChance: 0.05,
  critMult: 2.2,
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

// The bosses have their own dial on top: health, damage, and how quickly one attack follows the next.
export const BOSS_TUNE = { hp: 1.45, damage: 1.15, haste: 1.2 };
// And so does everybody else. `early` is extra bite on floors 1, 2 and 3, because the soft landing there is for the bosses.
export const GUEST_TUNE = { hp: 1.1, damage: 1.2, haste: 1.2, early: [2.1, 1.15, 1] };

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
  perFloor: 0.2, // chips hit this much harder every floor, so they never go out of style
};

// D8 / Q5 — jackpot meter
export const JACKPOT = {
  startTarget: 220,
  targetGrowth: 1.22,
  chipPayout: 90, // x the floor's money scale
};

export const DROPS = {
  ammoChance: 0.17,
  healthChance: 0.07,
  healthAmount: 15,
  gearChance: 0.012, // guns come from machines and bosses; the odd one still falls out of somebody
  pickupLife: 40,
  // boss rooms: if a player in the fight is out of spare ammo, an ammo box appears this often so the fight can't dead-end
  mercyAmmoEvery: 8,
  ammoBoxMags: 2,
  // With no spare ammo at all you can still reload by scrounging loose rounds: a free magazine, but this many times slower
  scroungeReloadMult: 2.5,
  bossChips: 220, // chips a boss is worth on floor 1 (the Pit Boss still drops none)
};

// Money. Prices and chip drops grow together as you climb, so a spin always costs about as many kills.
export const ECON = {
  dropScale: 0.32, // everything guests drop is multiplied by this
  perFloor: 0.3, // both go up by this much of the floor-1 amount every floor
  pricePerFloor: 0.42, // prices climb a little faster than the money does
  endlessGrowth: 1.12, // past the last floor of the first lap they multiply instead
};
export const LAP = 11; // floors in one trip up the tower (ten, then the Ballers Club on the roof)
export function econ(floorIndex: number): number {
  const first = Math.min(floorIndex, LAP - 1);
  return (1 + ECON.perFloor * first) * Math.pow(ECON.endlessGrowth, Math.max(0, floorIndex - (LAP - 1)));
}
/** A tidy price: rounded to 5s when small and 25s when big. */
export function price(base: number, floorIndex: number): number {
  const first = Math.min(floorIndex, LAP - 1);
  const v = (base * econ(floorIndex) * (1 + ECON.pricePerFloor * first)) / (1 + ECON.perFloor * first), r = v < 200 ? 5 : v < 2000 ? 25 : 100;
  return Math.max(5, Math.round(v / r) * r);
}

// D20 — cashier prices
export const CASHIER = {
  healthPrice: 40, // x the floor's money scale, like every price
  healthAmount: 30,
  ammoPrice: 30,
  ammoMags: 4, // how many magazines of ammo one purchase gives
  repairPrice: 40,
  swapPrice: 60, // trade one part between your two guns
};

// Enemies are finite: packs are placed when a floor is built and nothing respawns.
export const POPULATION = {
  minDistFromSpawn: 560, // no pack closer than this to where you arrive
  packSpacing: 330, // packs are at least this far apart
  aggroRange: 420, // an idle enemy notices a player this close
  alertRange: 360, alertPerFloor: 25, // ...and wakes its friends within this distance (further every floor)
  guardDist: 150, // a pack guarding a slot machine stands about this far from it...
  guardExtra: 2, // ...and has this many more in it, one of them an elite (from floor 2)
  wanderRadius: 44,
  levelUpChance: 0.15, // chance a pack member is one level higher
  // ELITES: tougher enemies with a twist, worth more chips. More of them the higher you climb.
  eliteChance: 0.07,
  eliteChancePerFloor: 0.014,
};

export const ELITES: Record<string, { name: string; color: number; hp: number; chips: number; what: string }> = {
  comped: { name: 'Comped', color: 0xffd23e, hp: 1.8, chips: 3, what: 'loaded with chips' },
  wired: { name: 'Wired', color: 0x5af0ff, hp: 1.2, chips: 2, what: 'much faster' },
  explosive: { name: 'Unstable', color: 0xff6a2e, hp: 1.3, chips: 2, what: 'blows up when beaten' },
  champ: { name: 'THE BOUNCER', color: 0xff3b3b, hp: 9, chips: 6, what: 'the last guest in the VIP room' },
  insured: { name: 'Insured', color: 0xc08cff, hp: 1.1, chips: 2, what: 'the first five hits do nothing' },
};

// Blackjack table (in the rest floor and the Ballers Club for now)
export const BLACKJACK = {
  bets: [5, 10, 25, 50, 100, 250, 500, 1000],
  defaultBetIdx: 2,
  blackjackPays: 1.5, // a natural 21 pays 3 to 2
  dealerStandsOn: 17,
};

// Endless mode: after the Ballers Club the tower keeps going. Like a card game that raises the blinds,
// enemies multiply in toughness every floor, and every floor has a House Rule (src/data/rules.ts).
export const ENDLESS = {
  hpGrowth: 1.24, // enemy health x this for every floor past the first lap
  damageGrowth: 1.045,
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
  heatLimit: 9, // every this many uses on one floor, security comes for him
  guards: 3,
};

// D16 — Jimmy (Addict). Kills build "buzz"; go too long without one and he crashes.
export const JIMMY = {
  damagePerBuzz: 0.012,
  fireRatePerBuzz: 0.005,
  speedPerBuzz: 0.003,
  buzzLostPerHit: 2, // every hit he takes knocks this much buzz off
  cravingTime: 24, // seconds he can go without a kill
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
