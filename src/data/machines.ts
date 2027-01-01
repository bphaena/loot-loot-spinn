// THE SLOT MACHINES. Each one is its own little game with its own bets, odds and temper.
// What they do is in src/sim/machines.ts; what they look like is in src/game/machineView.ts.

export type MachineKind = 'sevens' | 'gunsmith' | 'buffet' | 'bells' | 'plinko' | 'wheel' | 'vault' | LiveKind;
/** The games you play with your hands: you decide when to stop, while it is happening. */
export type LiveKind = 'dumpster' | 'getaway' | 'rats';
export const LIVE_GAMES: LiveKind[] = ['dumpster', 'getaway', 'rats'];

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
    id: 'sevens', name: 'LUCKY 7s', tag: 'charms, chips, health', color: 0xff3b3b, color2: 0xffd23e, risk: 'LOW RISK', bets: [35, 100, 300], weight: 0, minFloor: 0,
    how: ['FIVE lines: across and corner to corner. Three of a kind on any line pays, and WILDS match anything.', 'One away? HOLD two reels and respin the third. Bigger bets win bigger charms.'],
  },
  gunsmith: {
    id: 'gunsmith', name: 'THE GUNSMITH', tag: 'rebuilds your gun', color: 0x6ac8ff, color2: 0xff9a2e, risk: 'YOU DECIDE', bets: [80], weight: 0, minFloor: 0,
    how: ['Every reel is a PART of the gun in your hands. LOCK the ones you love (each lock: price x1.5).', 'Do not like the result? Leave it. A FEATURE lifts every part and opens an EXTRA slot.'],
  },
  buffet: {
    id: 'buffet', name: 'BUFFET BONANZA', tag: 'big chip wins, loot', color: 0xff9a2e, color2: 0x9aff6a, risk: 'SWINGY', bets: [40, 120, 360], weight: 3, minFloor: 0,
    how: ['8 or more of the same dish anywhere gets eaten, and new food falls in. Chains build a multiplier.', '5 chains in one spin wins a CHARM. 7 chains wins a GUN. 4 dinner bells: FREE SPINS.'],
  },
  bells: {
    id: 'bells', name: "HELL'S BELLS", tag: 'curses, guns... or worse', color: 0xb01020, color2: 0xff6a2e, risk: 'TERRIBLE IDEA', bets: [120], weight: 2, minFloor: 1,
    how: ['Bet chips, your BLOOD, or your SPARE GUN. The prizes are far too good.', 'Three 6s and something very large climbs out of the machine.'],
  },
  plinko: {
    id: 'plinko', name: 'CHIP DROP', tag: 'gamble one gun part', color: 0x2ee6d6, color2: 0xff5ad1, risk: 'YOU PICK', bets: [75], weight: 2.5, minFloor: 0,
    how: ['Pick a part, set the RISK, drop it. Where it lands is how many rarities it goes up... or down.'],
  },
  wheel: {
    id: 'wheel', name: 'WHEEL OF MISFORTUNE', tag: 'anything can happen', color: 0xffd23e, color2: 0xc08cff, risk: 'FIRST ONE IS FREE', bets: [100], weight: 2, minFloor: 0,
    how: ['The first spin on every wheel is free.', 'Mostly nice. One slice is a skull. Do not think about the skull.'],
  },
  vault: {
    id: 'vault', name: 'VAULT CRACKER', tag: 'hold and spin, GRAND prize', color: 0x35d455, color2: 0xffd23e, risk: 'HIGH ROLLER', bets: [90, 270, 700], weight: 2, minFloor: 2,
    how: ['Gold sticks. Every new coin resets you to 3 spins. Fill the whole vault for the GRAND.'],
  },
  // weight 0: these do not take a slot machine's place. Every fight floor gets one of them on top (src/sim/map.ts).
  dumpster: {
    id: 'dumpster', name: 'DUMPSTER DIVE', tag: 'dig, and know when to stop', color: 0x9aff6a, color2: 0xffa02e, risk: 'DO NOT WAKE THEM', bets: [50, 150, 450], weight: 0, minFloor: 0,
    how: ['CLICK a bag to dig. Every clean bag is worth more. Find a RACCOON and you lose it all.', 'Press F to take the chips and go. Every other night one bag hides a CHARM.'],
  },
  getaway: {
    id: 'getaway', name: 'THE GETAWAY', tag: 'bail before the cops do', color: 0x4a8cff, color2: 0xff3b3b, risk: 'NERVES', bets: [50, 150, 450], weight: 0, minFloor: 0,
    how: ['The longer you drive, the more it pays. Press F to BAIL OUT with the money.', 'Still in the car when they catch you? Nothing. x15 adds a CHARM, x40 adds a GUN.'],
  },
  rats: {
    id: 'rats', name: 'RAT RACE', tag: 'back a rat, throw cheese', color: 0xffd23e, color2: 0xff8ad8, risk: 'NOT A REAL SPORT', bets: [50, 150, 450], weight: 0, minFloor: 0,
    how: ['Pick a rat with 1 to 5. Rats stop to sniff things. That is where you come in.', 'You have ONE cheese: press F when yours stops. If GARY wins you also get a CHARM.'],
  },
};
// ---- THE BONUS BAR: every spin you pay for lights one bulb. Light them all and the next spins are golden and free.
export const BONUS: Record<MachineKind, { need: number; spins: number; name: string; what: string }> = {
  sevens: { need: 10, spins: 5, name: '7 HEAVEN', what: '5 free spins, every win DOUBLED' },
  gunsmith: { need: 6, spins: 1, name: 'MASTERWORK', what: 'every part rolls far above its floor' },
  buffet: { need: 10, spins: 1, name: 'ALL YOU CAN EAT', what: '3 free tables, wins start at x2' },
  bells: { need: 4, spins: 1, name: 'THE DEVIL OWES YOU', what: 'a spin that cannot lose' },
  plinko: { need: 4, spins: 1, name: 'GOLDEN BALL', what: 'cannot go down, and one better' },
  wheel: { need: 4, spins: 1, name: 'GOLDEN WHEEL', what: 'no bad slices' },
  vault: { need: 7, spins: 1, name: 'INSIDE JOB', what: 'the vault starts half full' },
  dumpster: { need: 12, spins: 1, name: 'TRASH DAY', what: 'free dig, first bag is safe' },
  getaway: { need: 12, spins: 1, name: 'FULL TANK', what: 'free ride, safe up to x1.5' },
  rats: { need: 10, spins: 1, name: 'CHEESE PLATE', what: 'free race with TWO cheeses' },
};
// ---- THE THREE POTS: they grow with every spin on every machine, all run long, and each one MUST drop before it
// reaches its limit. The exact number is secret. All amounts are x the floor's money scale.
export const POTS = {
  mini: { name: 'MINI', start: 25, cap: 100, feed: 0.07, color: 0x5af0ff },
  major: { name: 'MAJOR', start: 100, cap: 360, feed: 0.035, color: 0xff5ad1 },
  grand: { name: 'GRAND', start: 500, cap: 1200, feed: 0.045, color: 0xffd23e },
};
export type PotId = keyof typeof POTS;
/** DOUBLE OR NOTHING: how many times in a row you may double one win. A fair coin, the only fair thing in here. */
export const DOUBLE = { max: 5, time: 0.9 };
/** Holding F spins again and again, this much faster. */
export const TURBO = 2.4;
export const MACHINE_IDS = Object.keys(MACHINES) as MachineKind[];

// ---- LUCKY 7s: a 3 x 3 window with five lines. `w` is how often each symbol shows up.
export type SevensId = 'cherry' | 'bell' | 'bullet' | 'clover' | 'shoe' | 'seven' | 'wild';
export const SEVENS = {
  symbols: ['cherry', 'bell', 'bullet', 'clover', 'shoe', 'seven', 'wild'] as SevensId[],
  weights: [29, 25, 15, 11.5, 8, 7, 4.5],
  // the five lines, as [row on reel 1, reel 2, reel 3]
  lines: [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]],
  wins: [
    { id: 'cherry', label: 'HEAL 12%' },
    { id: 'bell', label: 'CHIPS' },
    { id: 'bullet', label: 'AMMO + CHIPS' },
    { id: 'clover', label: 'PICK A CHARM' },
    { id: 'shoe', label: '3 FREE SPINS' },
    { id: 'seven', label: 'JACKPOT!' },
  ] as { id: SevensId; label: string }[],
  holdPrice: 0.5, // respinning one reel costs this share of the bet
  maxDry: 5, // never more losses in a row than this
  cherryHeal: 0.12, bellPays: 1, bulletPays: 0.4, sevenPays: 4,
  spinTime: 1.3,
};

// ---- THE GUNSMITH
export const GUNSMITH = {
  lockCostMult: 1.5,
  noLockBonus: 0.5, // rolls land this much higher when nothing is locked
  goldenBonus: 1.6, // MASTERWORK: rolls land this much higher
  featureChance: 0.07,
  featureNoLock: 0.05, // extra feature chance when nothing is locked
  spinTime: 1.5,
};

// ---- BUFFET BONANZA: a 6 x 5 table of food
export const BUFFET = {
  cols: 6, rows: 5,
  foods: ['shrimp', 'steak', 'cake', 'egg', 'lobster', 'pie', 'grape'],
  weights: [8.2, 5, 3.9, 3.3, 2.5, 3.6, 7.2],
  // pays for 8-9, 10-11, 12+ of one food, as a multiple of the bet
  pays: { shrimp: [0.05, 0.1, 0.2], grape: [0.05, 0.1, 0.2], steak: [0.05, 0.15, 0.4], cake: [0.1, 0.2, 0.5], pie: [0.1, 0.2, 0.7], egg: [0.1, 0.3, 1], lobster: [0.2, 0.6, 3] } as Record<string, number[]>,
  bell: 0.028, // chance each square is a dinner bell
  bellsForFree: 4,
  freeSpins: 5, bonusSpins: 3, bonusMult: 2,
  charmAt: 5, gunAt: 7, // chains needed
  stepTime: 0.62, // seconds per chain on screen
  firstTime: 0.5,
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
  spinTime: 2,
};

// ---- CHIP DROP
export const PLINKO = {
  rows: 10,
  risks: [
    { name: 'TOURIST', slots: [3, 2, 1, 1, 0, 0, 0, 1, 1, 2, 3] },
    { name: 'REGULAR', slots: [5, 3, 2, 1, 0, -1, 0, 1, 2, 3, 5] },
    { name: 'DEGENERATE', slots: [7, 5, 3, 2, -1, -2, -1, 2, 3, 5, 7] },
  ],
  dropTime: 2.5,
};

// ---- WHEEL OF MISFORTUNE: equal slices
export type WheelId = 'charm' | 'chips' | 'chips2' | 'heal' | 'gun' | 'tax' | 'mob' | 'skull' | 'maxhp' | 'again' | 'feature';
export const WHEEL = {
  slices: ['charm', 'chips', 'heal', 'tax', 'gun', 'chips', 'mob', 'charm', 'chips2', 'maxhp', 'again', 'chips', 'feature', 'tax', 'charm', 'skull'] as WheelId[],
  labels: { charm: 'CHARM', chips: 'CHIPS', chips2: 'BIG CHIPS', heal: 'FULL HEAL', gun: 'GUN', tax: 'HOUSE TAX', mob: 'AMBUSH', skull: 'SKULL', maxhp: '+12 MAX HP', again: 'SPIN AGAIN', feature: 'GUN FEATURE' } as Record<WheelId, string>,
  chips: 90, chips2: 300, // x the floor's money scale
  tax: 0.3, // share of your chips the house takes
  spinTime: 3.3,
};

// ---- VAULT CRACKER: hold and spin on a 5 x 3 vault
export const VAULT = {
  cells: 15,
  start: 4, // coins you begin with
  respins: 3,
  coinChance: 0.047, // per empty cell, per spin
  values: [{ v: 0.02, w: 44 }, { v: 0.04, w: 28 }, { v: 0.08, w: 12 }, { v: 0.2, w: 4 }, { v: 0.6, w: 1 }],
  charmChance: 0.017, gunChance: 0.008, doubleChance: 0.03,
  grandPays: 10,
  bonusStart: 7,
  spinTime: 0.5, // seconds per respin
};

// ---- DUMPSTER DIVE: 20 bags, some of them occupied. Wherever you stop, the average return is the same (`edge`).
export const DUMPSTER = {
  cols: 5, rows: 4,
  edge: 0.74,
  risks: [{ name: 'QUIET ALLEY', coons: 6 }, { name: 'FULL MOON', coons: 8 }, { name: 'RACCOON CITY', coons: 11 }],
  cap: 50, // the most one dive can pay, x the bet. Reaching it cashes you out
  charmChance: 0.5, // how often one of the clean bags hides a charm
  biteTime: 0.7, // the raccoon gets a moment to enjoy it
};

// ---- THE GETAWAY: the multiplier climbs by itself until it does not
export const GETAWAY = {
  intro: 1, // seconds of turning the key
  climb: 0.26, // x(t) = e^(climb * t): x2 after 2.7 seconds, x15 after 10
  edge: 0.74, // the chance of still driving at multiplier x is about edge / x
  early: 0.1, earlyTo: 1.5, // a little extra chance of at least leaving the parking lot
  goldenTo: 1.5, // FULL TANK: nobody catches you before this
  charmAt: 15, gunAt: 40, cap: 60,
};

// ---- RAT RACE: a real race, run step by step. `speed` is how fast each rat is when it is paying attention.
export const RATS = {
  field: [
    { name: 'TAX REFUND', ink: 0x9ab0c8, speed: 1, pays: 1.4 },
    { name: 'BIG CHEESE', ink: 0xffd23e, speed: 0.94, pays: 1.8 },
    { name: 'DAD', ink: 0xe0a868, speed: 0.89, pays: 2.5 },
    { name: 'SECOND MORTGAGE', ink: 0xff8ad8, speed: 0.83, pays: 4 },
    { name: 'GARY', ink: 0x9aff6a, speed: 0.72, pays: 14 },
  ],
  charmRat: 4,
  seconds: 6, // how long the fastest would take if it never stopped
  wobble: 0.6, newMood: 1, // speed changes this much, this often
  sniff: 0.6, sniffTime: 0.7, // chance per second to stop and sniff, and for how long
  cheese: 1, goldenCheese: 2, zoom: 1.25, zoomTime: 0.5, // a cheese ends a sniff and makes yours run
  photo: 1.1, // seconds on the finish line before it pays
};
