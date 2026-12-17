// The shapes of everything in the game world. No drawing or input code in here:
// this folder (src/sim) is pure game rules so it can later run on a server.

import type { FloorDef } from '../data/floors';
import type { StatLine } from '../data/weapons';

export const T_FLOOR = 0;
export const T_WALL = 1;
export const T_TABLE = 2; // low obstacle: you can jump onto / over it
export const T_BATH = 3; // bathroom floor = safe room
export const T_WRAP = 4; // the far door of a bathroom: walk in, come out the other side of the map
export const T_SOLID = 5; // invisible solid under a tall prop (slot machine, counter...)
export const T_BOSS = 6; // boss room floor

export interface Gear {
  id: number;
  baseId: string;
  rarity: number; // index into RARITIES
  slots: (string | null)[]; // trait ids, null = empty slot
  rolls: Record<StatLine, number>; // the "lines": multiplier per stat
  featureLevel: number;
  durability: number;
}

export type MenuState = null | { kind: 'slot' | 'cashier' | 'blackjack'; propId: number };

// One player's blackjack hand. Cards are 0..51 (rank = card % 13 with 0 = Ace, suit = floor(card / 13)).
export interface BlackjackHand {
  phase: 'player' | 'done';
  bet: number;
  deck: number[];
  player: number[];
  dealer: number[];
  result: '' | 'blackjack' | 'win' | 'lose' | 'bust' | 'push';
  payout: number; // chips handed back when the hand ended (0 on a loss)
}

export interface Player {
  id: number;
  classId: string;
  x: number; y: number; z: number; vz: number;
  peakZ: number; // highest point of the current jump/fall, for fall damage
  boostedFall: boolean; // set by a teammate boost (D18, later)
  onGround: boolean;
  aim: number; // radians
  moving: boolean;
  hp: number; maxHp: number;
  chips: number;
  weapon: Gear;
  mag: number;
  reserve: number;
  reloadT: number;
  scrounging: boolean; // reloading with no spare ammo (slow, free)
  fireCd: number;
  chipIdx: number; // selected chip denomination
  chargeT: number; // how long the chip throw has been wound up
  throwCd: number;
  boostT: number; boostStacks: number; // D17 kill reward
  jackpotT: number; // Kenny: time left where every hit is a jackpot hit
  invuln: number;
  hurtT: number;
  dead: boolean;
  menu: MenuState;
  kills: number;
  shots: number;
  inSafeRoom: boolean;
  bjBetIdx: number; // which bet size is selected at the blackjack table
  bj: BlackjackHand | null;
}

export interface Enemy {
  id: number;
  type: string;
  level: number;
  x: number; y: number;
  hp: number; maxHp: number;
  state: string;
  stateT: number;
  cd: number; // attack cooldown
  cd2: number; // second cooldown (rally, counter...)
  dirX: number; dirY: number;
  homeX: number; homeY: number;
  facing: number; // -1 or 1
  moving: boolean;
  hurtT: number;
  buffT: number;
  angry: boolean;
  seed: number;
  targetId: number;
  phase: number;
  bossRoom: boolean; // belongs to the boss room: must be beaten to unlock the elevator
  dead: boolean;
}

export interface Projectile {
  id: number;
  kind: 'bullet' | 'chip' | 'coin' | 'dice' | 'champagne' | 'reflect';
  fromPlayer: boolean;
  ownerId: number;
  x: number; y: number; z: number;
  vx: number; vy: number;
  damage: number;
  radius: number;
  life: number;
  pierce: number;
  bounces: number;
  chipValue: number; // for thrown chips
  chipIdx: number;
  charged: boolean;
  hit: number[]; // enemy ids already hit (for piercing)
  dead: boolean;
}

export interface Pickup {
  id: number;
  kind: 'chips' | 'ammo' | 'health' | 'gear';
  x: number; y: number;
  vx: number; vy: number;
  value: number;
  gear?: Gear;
  age: number;
  dead: boolean;
}

export interface Shockwave {
  id: number;
  x: number; y: number;
  r: number; maxR: number; speed: number;
  damage: number;
  hit: number[];
  dead: boolean;
}

export interface SpinResult {
  slots: (string | null)[];
  rolls: Record<StatLine, number>;
  feature: boolean;
  newRarity: number;
}

export interface Prop {
  id: number;
  kind: 'slot' | 'slotDecor' | 'cashier' | 'elevator' | 'arrival' | 'bathSign' | 'sink' | 'blackjack' | 'bossSign' | 'clubSign';
  x: number; y: number;
  open?: boolean; // elevator
  // gear slot machine state
  spinT?: number;
  spinPlayer?: number;
  pending?: SpinResult | null;
  lastFeature?: boolean;
}

export interface Bathroom {
  side: 'west' | 'east';
  // tile rectangle of the safe room
  tx: number; ty: number; tw: number; th: number;
}

export interface Floor {
  def: FloorDef;
  index: number;
  w: number; h: number;
  tiles: Uint8Array;
  props: Prop[];
  bathrooms: Bathroom[];
  wraps: { tx: number; ty: number; side: 'west' | 'east' }[];
  bossRoom?: { tx: number; ty: number; tw: number; th: number; doorX: number; doorY: number }; // interior, in tiles; door in world pixels
  spawn: { x: number; y: number };
  time: number;
  spawnT: number;
  objectiveDone: boolean;
  bossAwake: boolean; // has the boss room fight started
}

// Things that happened this step, for the screen and speakers to react to.
export type SimEvent =
  | { type: 'shot'; x: number; y: number; weapon: string }
  | { type: 'chipThrow'; x: number; y: number; charged: boolean }
  | { type: 'damage'; x: number; y: number; amount: number; crit: boolean; jackpot: boolean; toPlayer: boolean }
  | { type: 'kill'; x: number; y: number; enemy: string }
  | { type: 'pickup'; kind: string; value: number; playerId: number }
  | { type: 'jackpot'; x: number; y: number; chips: number }
  | { type: 'spinStart'; propId: number }
  | { type: 'spinEnd'; propId: number; feature: boolean }
  | { type: 'counter'; x: number; y: number }
  | { type: 'counterStance'; x: number; y: number }
  | { type: 'text'; x: number; y: number; text: string; color: number }
  | { type: 'sound'; name: string }
  | { type: 'wrap'; playerId: number }
  | { type: 'floor'; index: number }
  | { type: 'shockwave'; x: number; y: number }
  | { type: 'land'; x: number; y: number }
  | { type: 'bossRoomCleared' }
  | { type: 'bossRoomEntered'; boss: string };

export type Action =
  | { type: 'spin' }
  | { type: 'buy'; item: 'health' | 'ammo' | 'repair' }
  | { type: 'blackjack'; move: 'deal' | 'hit' | 'stand' | 'double' | 'betUp' | 'betDown' }
  | { type: 'closeMenu' };

// What one player wants to do this step. The simulation only ever sees these.
export interface InputCmd {
  moveX: number; moveY: number;
  aimX: number; aimY: number; // world position being aimed at
  fire: boolean;
  throwHeld: boolean;
  jump: boolean;
  reload: boolean;
  interact: boolean;
  chipNext: boolean;
  chipPrev: boolean;
  actions: Action[];
}

export function emptyInput(): InputCmd {
  return { moveX: 0, moveY: 0, aimX: 0, aimY: 0, fire: false, throwHeld: false, jump: false, reload: false, interact: false, chipNext: false, chipPrev: false, actions: [] };
}

export interface World {
  seed: number;
  time: number;
  nextId: number;
  floorIndex: number;
  floor: Floor;
  players: Player[]; // never assume there is exactly one
  enemies: Enemy[];
  projectiles: Projectile[];
  pickups: Pickup[];
  shockwaves: Shockwave[];
  jackpot: { value: number; target: number; count: number };
  events: SimEvent[];
  status: 'playing' | 'won' | 'lost';
  endT: number; // countdown before the win/death screen shows
  stats: { kills: number; chipsEarned: number; jackpots: number; spins: number; features: number; hands: number };
}
