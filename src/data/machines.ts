// THE SLOT MACHINES. Each one is its own little game with its own bets, odds and temper.
// What they do is in src/sim/machines.ts; what they look like is in src/game/machineView.ts.

export type MachineKind = 'sevens' | 'gunsmith' | 'buffet' | 'bells' | 'plinko' | 'wheel' | 'vault';

export interface MachineDef {
  id: MachineKind;
  name: string;
  tag: string; // one line on what it is for, shown on the floor
  color: number;
  color2: number;
  risk: string; // shown on the machine
  bets: number[]; // floor-1 prices; every floor multiplies them
  weight: number; // how often it turns up
  minFloor: number; // first floor it can turn up on (0 = floor 1)
  how: string[]; // the rules, shown on the machine itself
}

export const MACHINES: Record<MachineKind, MachineDef> = {
  sevens: {
    id: 'sevens', name: 'LUCKY 7s', tag: 'charms, chips, health', color: 0xff3b3b, color2: 0xffd23e, risk: 'LOW RISK', bets: [80, 200, 480], weight: 0, minFloor: 0,
    how: ['Three of a kind pays. Land a PAIR and you may HOLD it and respin the third reel.', 'Never loses three times in a row. Bigger bets win bigger charms.'],
  },
  gunsmith: {
    id: 'gunsmith', name: 'THE GUNSMITH', tag: 'rebuilds your gun', color: 0x6ac8ff, color2: 0xff9a2e, risk: 'YOU DECIDE', bets: [90], weight: 0, minFloor: 0,
    how: ['Every reel is a PART of the gun in your hands. LOCK the ones you love (each lock: price x1.5).', 'Do not like the result? Leave it. A FEATURE lifts every part and opens an EXTRA slot.'],
  },
  buffet: {
    id: 'buffet', name: 'BUFFET BONANZA', tag: 'big chip wins, loot', color: 0xff9a2e, color2: 0x9aff6a, risk: 'SWINGY', bets: [90, 220, 550], weight: 3, minFloor: 0,
    how: ['8 or more of the same dish anywhere gets eaten, and new food falls in. Chains build a multiplier.', '4 chains in one spin wins a CHARM. 6 chains wins a GUN. 4 dinner bells: FREE SPINS.'],
  },
  bells: {
    id: 'bells', name: "HELL'S BELLS", tag: 'curses, guns... or worse', color: 0xb01020, color2: 0xff6a2e, risk: 'TERRIBLE IDEA', bets: [160], weight: 2, minFloor: 1,
    how: ['Bet chips, your BLOOD, or your SPARE GUN. The prizes are far too good.', 'Three 6s and something very large climbs out of the machine.'],
  },
  plinko: {
    id: 'plinko', name: 'CHIP DROP', tag: 'gamble one gun part', color: 0x2ee6d6, color2: 0xff5ad1, risk: 'YOU PICK', bets: [90], weight: 2.5, minFloor: 0,
    how: ['Pick a part, set the RISK, drop it. Where it lands is how many rarities it goes up... or down.'],
  },
  wheel: {
    id: 'wheel', name: 'WHEEL OF MISFORTUNE', tag: 'anything can happen', color: 0xffd23e, color2: 0xc08cff, risk: 'FIRST ONE IS FREE', bets: [120], weight: 2, minFloor: 0,
    how: ['One free spin per wheel. After that the price DOUBLES every time.', 'Mostly nice. One slice is a skull. Do not think about the skull.'],
  },
  vault: {
    id: 'vault', name: 'VAULT CRACKER', tag: 'hold and spin, GRAND prize', color: 0x35d455, color2: 0xffd23e, risk: 'HIGH ROLLER', bets: [220, 550], weight: 2, minFloor: 2,
    how: ['Gold sticks. Every new coin resets you to 3 spins. Fill the whole vault for the GRAND.'],
  },
};
/** A machine gets greedier the more you play it: every paid spin puts its price up by this share. Go and find another one. */
export const GREED = 0.2;
export const MACHINE_IDS = Object.keys(MACHINES) as MachineKind[];

// ---- LUCKY 7s: what a spin can land on. `w` is how often.
export type SevensId = 'cherry' | 'bell' | 'bullet' | 'clover' | 'shoe' | 'seven';
export const SEVENS = {
  symbols: ['cherry', 'bell', 'bullet', 'clover', 'shoe', 'seven'] as SevensId[],
  wins: [
    { id: 'cherry', w: 13, label: 'HEAL 35%' },
    { id: 'bell', w: 17, label: 'CHIPS x2' },
    { id: 'bullet', w: 9, label: 'FULL AMMO + REPAIR' },
    { id: 'clover', w: 25, label: 'PICK A CHARM' },
    { id: 'shoe', w: 4, label: '3 FREE SPINS' },
    { id: 'seven', w: 3, label: 'JACKPOT!' },
  ] as { id: SevensId; w: number; label: string }[],
  lose: 45,
  pairOnLoss: 0.55, // a losing spin shows a pair this often (so you can hold it)
  holdPrice: 0.75, // holding the pair costs this share of the bet
  holdHit: 0.36, // ...and completes it this often
  maxDry: 2, // never more losses in a row than this
  bellPays: 2,
  sevenPays: 8,
  spinTime: 2.1,
};

// ---- THE GUNSMITH
export const GUNSMITH = {
  lockCostMult: 1.5,
  noLockBonus: 0.5, // rolls land this much higher when nothing is locked
  featureChance: 0.09,
  featureNoLock: 0.05, // extra feature chance when nothing is locked
  spinTime: 2.2,
};

// ---- BUFFET BONANZA: a 6 x 5 table of food
export const BUFFET = {
  cols: 6, rows: 5,
  foods: ['shrimp', 'steak', 'cake', 'egg', 'lobster', 'pie', 'grape'],
  weights: [8.2, 5, 3.9, 3.3, 2.5, 3.6, 7.2],
  // pays for 8-9, 10-11, 12+ of one food, as a multiple of the bet
  pays: { shrimp: [0.1, 0.15, 0.4], grape: [0.1, 0.2, 0.5], steak: [0.15, 0.4, 1.2], cake: [0.2, 0.6, 1.8], pie: [0.25, 0.7, 2.2], egg: [0.3, 0.9, 3], lobster: [0.6, 1.8, 9] } as Record<string, number[]>,
  bell: 0.028, // chance each square is a dinner bell
  bellsForFree: 4,
  freeSpins: 5,
  charmAt: 4, gunAt: 6, // chains needed
  stepTime: 0.95, // seconds per chain on screen
  firstTime: 0.8,
};

// ---- HELL'S BELLS
export const BELLS = {
  bloodShare: 0.35, // blood bet: this share of your current health
  outcomes: [
    { id: 'lose', w: 27 }, // nothing. he laughs
    { id: 'horns', w: 25 }, // pick a cursed charm
    { id: 'halo', w: 15 }, // a gun far above the floor you are on
    { id: 'soul', w: 12 }, // +15 max health and a full heal
    { id: 'fire', w: 13 }, // an ambush of elites, loaded with chips
    { id: 'six', w: 8 }, // THE ONE-ARMED BANDIT
  ],
  haloTier: 2.2,
  soulHp: 15,
  mob: 6,
  spinTime: 2.8,
};

// ---- CHIP DROP
export const PLINKO = {
  rows: 10,
  risks: [
    { name: 'TOURIST', slots: [3, 2, 1, 1, 0, 0, 0, 1, 1, 2, 3] },
    { name: 'REGULAR', slots: [5, 3, 2, 1, 0, -1, 0, 1, 2, 3, 5] },
    { name: 'DEGENERATE', slots: [7, 5, 3, 2, -1, -2, -1, 2, 3, 5, 7] },
  ],
  dropTime: 3.6,
};

// ---- WHEEL OF MISFORTUNE: equal slices
export type WheelId = 'charm' | 'chips' | 'chips2' | 'heal' | 'gun' | 'tax' | 'mob' | 'skull' | 'maxhp' | 'again' | 'feature';
export const WHEEL = {
  slices: ['charm', 'chips', 'heal', 'tax', 'gun', 'chips', 'mob', 'charm', 'chips2', 'maxhp', 'again', 'chips', 'feature', 'tax', 'charm', 'skull'] as WheelId[],
  labels: { charm: 'CHARM', chips: 'CHIPS', chips2: 'BIG CHIPS', heal: 'FULL HEAL', gun: 'GUN', tax: 'HOUSE TAX', mob: 'AMBUSH', skull: 'SKULL', maxhp: '+12 MAX HP', again: 'SPIN AGAIN', feature: 'GUN FEATURE' } as Record<WheelId, string>,
  chips: 90, chips2: 300, // x the floor's money scale
  tax: 0.3, // share of your chips the house takes
  spinTime: 4.6,
};

// ---- VAULT CRACKER: hold and spin on a 5 x 3 vault
export const VAULT = {
  cells: 15,
  start: 4, // coins you begin with
  respins: 3,
  coinChance: 0.047, // per empty cell, per spin
  values: [{ v: 0.04, w: 44 }, { v: 0.08, w: 28 }, { v: 0.15, w: 12 }, { v: 0.4, w: 4 }, { v: 1.2, w: 1 }],
  charmChance: 0.045, gunChance: 0.016, doubleChance: 0.03,
  grandPays: 25,
  spinTime: 0.85, // seconds per respin
};
