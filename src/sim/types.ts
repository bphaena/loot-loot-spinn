// The shapes of everything in the game world. No drawing or input code in here:
// this folder (src/sim) is pure game rules so it can later run on a server.

import type { FloorDef } from '../data/floors';
import type { StatLine } from '../data/weapons';

export const T_FLOOR = 0;
export const T_WALL = 1;
export const T_TABLE = 2; // low obstacle: blocks walking, but shots fly over it
export const T_BATH = 3; // bathroom floor = safe room
export const T_WRAP = 4; // the far door of a bathroom: walk in, come out the other side of the map
export const T_SOLID = 5; // invisible solid under a tall prop (slot machine, counter...)
export const T_BOSS = 6; // boss room floor
export const T_CRACK = 7; // cracked wall: solid until a player smashes it, then it becomes plain floor

export interface Gear {
  id: number;
  baseId: string;
  rarity: number; // index into RARITIES
  slots: (string | null)[]; // trait ids, null = empty slot
  rolls: Record<StatLine, number>; // the "lines": multiplier per stat
  featureLevel: number;
  durability: number;
  // ammo travels with the gun (so a gun in your second slot, or on the floor, keeps what it had)
  mag: number;
  reserve: number;
  // gear slot machine locks: locked reels / lines are not re-rolled, but each lock makes the spin cost more
  lockSlots: boolean[];
  lockLines: StatLine[];
}

export type MenuState = null | { kind: 'slot' | 'cashier' | 'blackjack' | 'elevator'; propId: number };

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
  x: number; y: number;
  aim: number; // radians
  // dash (Shift) and parry (Space)
  dashT: number; dashCd: number; dashX: number; dashY: number;
  parryT: number; parryCd: number;
  parryFlash: number; // counts down after a successful parry (for the screen)
  slowT: number; weakT: number; // debuffs
  tickT: number; // time until a puddle / gas cloud can hurt again
  // second weapon slot
  stash: Gear | null;
  switchT: number;
  burstLeft: number; burstT: number; // burst guns
  gunCharge: number; // charge guns: how long the trigger has been held
  bloom: number; // extra spread built up by holding the trigger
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
  // Slick: Focus (it runs on parryT / parryCd) and what he has soaked up
  count: number;
  focusOn: boolean; focusMax: number; // is the ring up, and how long this one lasts in total
  focusGot: number; // caught so far by the current Focus
  focusUses: number; // times used on this floor
  parryCdMax: number; // length of the current cooldown (for the screen)
  abilityKind: '' | 'burst' | 'heal'; abilityT: number; // what he is charging, and for how long
  // Jimmy
  buzz: number;
  cravingT: number; // seconds left before withdrawal
  withdrawal: boolean;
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
  stunT: number; // parried: cannot act, takes extra damage
  kx: number; ky: number; // knockback speed
  n: number; // shots fired so far in the current attack
  a: number; // spare angle (spirals)
  atk: number; // attacks made so far (to cycle through patterns)
  t2: number; // spare timer (boss specials)
  pot: number; // Speed Dealer: chips drained so far
  hunt?: boolean; // security called on Slick: never gives up the chase
  angry: boolean;
  seed: number;
  targetId: number;
  phase: number;
  bossRoom: boolean; // belongs to the boss room: must be beaten to unlock the elevator
  dead: boolean;
}

export interface Projectile {
  id: number;
  kind: 'bullet' | 'chip' | 'coin' | 'dice' | 'champagne' | 'reflect' | 'card' | 'cork' | 'pill' | 'curse' | 'shell' | 'rail' | 'pcard';
  look: string; // which picture to draw (the gun base for player bullets)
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
  homing: number; // radians per second it steers toward the nearest player
  explode: number; // blast radius when it lands (0 = none)
  knockback: number;
  effect: '' | 'slow' | 'weak'; // debuff applied to a player it hits
  unblockable: boolean; // cannot be parried
  parried: boolean; // an enemy shot the player sent back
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
  keep?: boolean; // placed with the floor: never expires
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

// A circle on the floor: first a warning, then it goes off, then (optionally) it lingers as a hazard.
export interface Zone {
  id: number;
  x: number; y: number; r: number;
  delay: number; // warning time left before it goes off
  life: number; // how long it lingers after going off
  damage: number; // when it goes off
  tick: number; // damage per second while standing in the lingering hazard
  effect: '' | 'slow' | 'weak';
  effectTime: number;
  look: 'blast' | 'puddle' | 'cloud';
  dead: boolean;
}

// A laser beam that turns. First a thin warning line, then it burns.
export interface Beam {
  id: number;
  ownerId: number;
  angle: number; turn: number; // radians, radians per second
  delay: number; life: number;
  width: number; length: number; reach: number; // reach = where it currently hits a wall
  damage: number;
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
  kind: 'slot' | 'slotDecor' | 'cashier' | 'elevator' | 'arrival' | 'bathSign' | 'sink' | 'blackjack' | 'bossSign' | 'clubSign' | 'pillarDecor';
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

/** A cracked wall: a few tiles that all come down together. x, y = its middle in world pixels. */
export interface CrackWall { tiles: number[]; hp: number; vertical: boolean; x: number; y: number }

export interface Floor {
  def: FloorDef;
  index: number;
  w: number; h: number;
  tiles: Uint8Array;
  props: Prop[];
  bathrooms: Bathroom[];
  wraps: { tx: number; ty: number; side: 'west' | 'east' }[];
  bossRoom?: { tx: number; ty: number; tw: number; th: number; doorX: number; doorY: number }; // interior, in tiles; door in world pixels
  rooms: { tx: number; ty: number; tw: number; th: number }[]; // the maze's rooms, in tiles: where packs like to be
  vaults: { tx: number; ty: number; tw: number; th: number }[]; // sealed rooms behind cracked walls
  stashes: { x: number; y: number; vault: boolean }[]; // where loot is lying when you arrive
  cracks: CrackWall[]; // the ones still standing
  gate: number[]; // tile indexes of the boss room doorway
  enemyTotal: number; // how many enemies the floor started with (Jimmy's buzz cap)
  gateClosed: boolean; // the doorway is sealed while the boss fight is on
  fightT: number; // seconds since the boss fight started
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
  | { type: 'dash'; x: number; y: number }
  | { type: 'parry'; x: number; y: number; melee: boolean }
  | { type: 'explosion'; x: number; y: number; r: number }
  | { type: 'absorb'; x: number; y: number }
  | { type: 'focus'; x: number; y: number; missed: boolean }
  | { type: 'spend'; x: number; y: number; kind: 'burst' | 'heal'; amount: number }
  | { type: 'withdrawal'; x: number; y: number }
  | { type: 'security'; x: number; y: number }
  | { type: 'zone'; x: number; y: number; look: string }
  | { type: 'drain'; x: number; y: number; amount: number }
  | { type: 'crackHit'; x: number; y: number }
  | { type: 'crackBroken'; x: number; y: number; vertical: boolean; vault: boolean }
  | { type: 'bossRoomCleared' }
  | { type: 'bossRoomEntered'; boss: string };

export type Action =
  | { type: 'spin' }
  | { type: 'lock'; what: 'slot' | 'line'; index: number }
  | { type: 'buy'; item: 'health' | 'ammo' | 'repair' }
  | { type: 'blackjack'; move: 'deal' | 'hit' | 'stand' | 'double' | 'betUp' | 'betDown' }
  | { type: 'elevator'; choice: 'cashOut' | 'climb' }
  | { type: 'closeMenu' };

// What one player wants to do this step. The simulation only ever sees these.
export interface InputCmd {
  moveX: number; moveY: number;
  aimX: number; aimY: number; // world position being aimed at
  fire: boolean;
  throwHeld: boolean;
  dash: boolean;
  parry: boolean;
  burstHeld: boolean; // Slick: hold to charge a burst
  healHeld: boolean; // Slick: hold to charge a heal
  switchWeapon: boolean;
  reload: boolean;
  interact: boolean;
  chipNext: boolean;
  chipPrev: boolean;
  actions: Action[];
}

export function emptyInput(): InputCmd {
  return { moveX: 0, moveY: 0, aimX: 0, aimY: 0, fire: false, throwHeld: false, dash: false, parry: false, burstHeld: false, healHeld: false, switchWeapon: false, reload: false, interact: false, chipNext: false, chipPrev: false, actions: [] };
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
  zones: Zone[];
  beams: Beam[];
  jackpot: { value: number; target: number; count: number };
  events: SimEvent[];
  status: 'playing' | 'won' | 'lost';
  endT: number; // countdown before the win/death screen shows
  stats: { kills: number; chipsEarned: number; jackpots: number; spins: number; features: number; hands: number; parries: number };
}
