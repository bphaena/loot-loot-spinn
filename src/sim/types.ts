// The shapes of everything in the game world. No drawing or input code in here:
// this folder (src/sim) is pure game rules so it can later run on a server.

import type { FloorDef } from '../data/floors';
import type { MachineKind } from '../data/machines';
import type { EffectiveStats } from '../data/weapons';

export const T_FLOOR = 0;
export const T_WALL = 1;
export const T_TABLE = 2; // low obstacle: blocks walking, but shots fly over it
export const T_BATH = 3; // bathroom floor = safe room
export const T_WRAP = 4; // the far door of a bathroom: walk in, come out the other side of the map
export const T_SOLID = 5; // invisible solid under a tall prop (slot machine, counter...)
export const T_BOSS = 6; // boss room floor
export const T_SIDE = 7; // side room floor
export const T_COLD = 8; // cold plunge pool (Deep Tissue's room)

/** One part of a gun. What it does is in src/data/weapons.ts. */
export interface Part { id: string; rarity: number }

export interface Gear {
  id: number;
  baseId: string; // the frame
  rarity: number; // index into RARITIES: the average of its four core parts
  parts: (Part | null)[]; // barrel, trigger, magazine, ammo, then 0-2 attachment slots (null = empty)
  locks: boolean[]; // parts the Gunsmith will not touch
  featureLevel: number;
  durability: number;
  // ammo travels with the gun (so a gun in your second slot, or on the floor, keeps what it had)
  mag: number;
  reserve: number;
}

// "Pick one of three": what you get from charm wins, prize crates and bosses.
export type PickOption =
  | { kind: 'charm'; id: string }
  | { kind: 'gun'; gear: Gear }
  | { kind: 'part'; slot: number; part: Part }
  | { kind: 'chips'; n: number };
export interface Pick { title: string; options: PickOption[]; chips: number } // chips = what you get for taking none of them


export type MenuState = null | { kind: 'machine' | 'cashier' | 'blackjack' | 'elevator'; propId: number };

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
  // lucky charms: id -> how many
  charms: Record<string, number>;
  charmVer: number; // goes up whenever charms change
  bonusHp: number; // extra max health won from machines
  losses: number; // losing spins this run (Sunk Cost)
  picks: Pick[]; // prizes waiting to be chosen
  // little counters some gun parts and charms need
  shotN: number; // shots since the last lucky seventh
  fresh: boolean; // the next shot is the first since a reload
  streak: number; streakT: number;
  pokerT: number;
  calmT: number; // seconds since anybody was after you (you walk faster when nobody is)
  moveT: number; // seconds spent moving without a stop
  orbitA: number; petT: number; botT: number; regenT: number;
  dashHit: number[]; // enemies already cut by this dash
  kx: number; ky: number; // being shoved or pulled
  sample: string; sampleT: number; // free sample from the clinic
  lit: boolean; // standing in a spotlight
  hatT: number;
  seenT: number; // seconds since the player last hurt anyone (used by hints)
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
  elite: string; // '' or an id from ELITES
  shield: number; // hits that do nothing before it can be hurt
  burnT: number; burnDps: number; burnBy: number;
  chill: number; frozenT: number; markT: number; markAmt: number; zapT: number;
  open: number; // armoured bosses: seconds left of being vulnerable
  room: number; // side room it belongs to (-1 = none)
  count: number; // spare counter
  recent: number; // bosses and challenge-room guests: damage taken over about the last second
  list: number[]; // spare list (reels, order of the shells...)
  card: number; // the 21 Club: the card this guest is wearing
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
  kind: 'bullet' | 'chip' | 'coin' | 'dice' | 'champagne' | 'reflect' | 'card' | 'cork' | 'pill' | 'curse' | 'shell' | 'rail' | 'pcard'
    | 'saw' | 'spray' | 'sound' | 'heel' | 'knife' | 'note' | 'dove' | 'ball' | 'feather' | 'towel' | 'bag' | 'glitter' | 'seven';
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
  fx?: EffectiveStats; // the gun it came from (on-hit effects)
  age: number;
  wave: number; // weaves from side to side
  rehit: number; rehitT: number;
  grow: number;
  boomerang: boolean; back: boolean; maxLife: number;
  bounced: boolean;
  wait: number; // hangs in the air this long before it flies
  proc: boolean; // made by an effect, so it does not set off more effects
  dead: boolean;
}

export interface Pickup {
  id: number;
  kind: 'chips' | 'ammo' | 'health' | 'gear' | 'prize';
  x: number; y: number;
  vx: number; vy: number;
  value: number;
  gear?: Gear;
  pick?: Pick;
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
  look: 'blast' | 'puddle' | 'cloud' | 'fire' | 'stone' | 'claw' | 'steam' | 'bomb' | 'hat' | 'safe' | 'ball';
  hitsEnemies?: boolean; // hurts everybody, not just players
  w?: number; h?: number; // set = a rectangle this big around (x, y) instead of a circle
  burst?: { kind: Projectile['kind']; n: number; speed: number; damage: number }; // shots that fly out when it goes off
  from: number; // the warning time it started with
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

// ---------------------------------------------------------------- slot machines
// The rules work out the whole result the moment you pull the lever; `show` is the script the screen acts out.
export type Show =
  | { kind: 'sevens'; grid: string[]; lines: { line: number; sym: string }[]; win: string; held: number } // grid: reel by reel, top to bottom. held: the reel that respun (-1 = all)
  | { kind: 'double'; card: number; pick: number; stake: number; won: boolean }
  | { kind: 'gunsmith'; parts: (Part | null)[]; feature: boolean; before: (Part | null)[]; rarity: number }
  | { kind: 'buffet'; spins: { grid: string[][]; steps: { win: number[]; foods: string[]; mult: number; pay: number; next: string[] }[]; bells: number; free: boolean; at: number }[]; pay: number; chains: number; charm: boolean; gun: boolean }
  | { kind: 'bells'; reels: string[]; outcome: string }
  | { kind: 'plinko'; path: number[]; slot: number; delta: number; before: Part; after: Part; partSlot: number; risk: number }
  | { kind: 'wheel'; slice: number; id: string }
  | { kind: 'vault'; spins: { cells: (VaultCell | null)[]; fresh: number[]; left: number }[]; pay: number; charms: number; guns: number; mult: number; grand: boolean }
  // the live games: these are still being played while they are on screen
  | { kind: 'dumpster'; bags: ('clean' | 'coon' | 'charm')[]; open: number[]; coons: number; mult: number; hit: number; charm: boolean }
  | { kind: 'getaway'; crash: number; bail: number }
  | { kind: 'rats'; pick: number; rats: RatRun[]; cheese: number; since: number; t: number; winner: number };
export interface RatRun { x: number; v: number; mood: number; sniff: number; zoom: number } // x: 0 = start, 1 = finish line
export interface VaultCell { k: 'coin' | 'charm' | 'gun' | 'double'; v: number }

export interface Machine {
  kind: MachineKind;
  bet: number; // which bet size
  free: number; // free spins waiting
  spins: number; // times played
  paidSpins: number; // times paid for: the price goes up with each one
  dry: number; // losses in a row
  heat: number; // bulbs lit on the bonus bar
  hot: number; // golden spins waiting
  golden: boolean; // the spin on screen is a golden one
  fast: boolean; // spinning with F held down
  stake: number; // DOUBLE OR NOTHING: what you could double right now (0 = nothing)
  doubled: number; // times doubled so far
  pot: string; // a pot that dropped on this spin
  busy: number; busyMax: number; // seconds left of the current spin
  by: number; // player id
  phase: 'idle' | 'spin' | 'result' | 'offer'; // offer = Gunsmith asking keep it or leave it
  show: Show | null;
  paid: number; // chips the last spin cost
  won: number; // chips it paid
  msg: string; // what happened, in words
  good: number; // how good it was: -1 bad, 0 nothing, 1 nice, 2 big, 3 huge
  canHold: boolean; // LUCKY 7s: one reel away from a win
  holdReel: number; // ...and which reel that is
  wager: 'chips' | 'blood' | 'gun'; // HELL'S BELLS
  sel: number; risk: number; // CHIP DROP
  fed: number; // chips thrown into it (better luck)
  put: number; // live games: chips bet since the last golden round, which pays on the average of them
}


export interface Prop {
  id: number;
  kind: 'machine' | 'decor' | 'cashier' | 'elevator' | 'arrival' | 'bathSign' | 'sink' | 'blackjack' | 'bossSign' | 'clubSign' | 'sideSign'
    | 'breakable' | 'globe' | 'gold' | 'samples' | 'hat' | 'buffetTable' | 'coaster' | 'bossDoor';
  look?: string; // which picture (decor)
  x: number; y: number;
  open?: boolean; // elevator
  used?: boolean; // buffet table, samples, coaster
  hp?: number; // things that can be broken
  link?: number; // top hats: the other one
  room?: number; // side signs: which room
  machine?: Machine;
}

// Special places on a floor.
export interface Spot {
  kind: 'tub' | 'light' | 'vent';
  x: number; y: number; r: number;
  left: number; // tub: healing left. vent: time to the next burst
  vx: number; vy: number;
  boss?: boolean;
}

/** A side room: walk in, the door locks, beat its game, take the prize. */
export interface SideRoom {
  id: number;
  kind: 'club21' | 'roulette' | 'vip' | 'hotseat';
  tx: number; ty: number; tw: number; th: number;
  doorX: number; doorY: number;
  gate: number[];
  state: 'idle' | 'active' | 'won' | 'lost';
  sum: number; // the 21 Club: cards added up so far
  stage: number; // which round it is on
  busts: number; // the 21 Club: times over 21
  fill: number; // THE HOT SEAT: 0 to 1
  wave: number; // roulette: balls still to come. THE HOT SEAT: seconds to the next thrown drink
  spawnT: number;
  light: { x: number; y: number; vx: number; vy: number } | null; // THE HOT SEAT
  t: number;
}

/** The roulette floor: patches of red and black. When the ball lands, be on the colour that was called. */
export interface Roulette {
  tx: number; ty: number; tw: number; th: number;
  t: number; // seconds until the ball lands
  period: number;
  call: 0 | 1; // 0 = red is safe, 1 = black is safe
  damage: number;
  flash: number;
  patch: number; // tiles per square
}

export interface CoasterState {
  t: number; dist: number; length: number; speed: number;
  score: number; combo: number; comboT: number; best: number; shots: number; hits: number;
  lean: number; done: boolean; duckT: number;
  bars: { at: number; hit: boolean }[];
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
  sideRooms: SideRoom[];
  spots: Spot[];
  roulette: Roulette | null;
  coaster: CoasterState | null;
  rule: string; // endless mode: this floor's House Rule
  next: string[]; // where the elevator offers to go (themes)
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
  | { type: 'damage'; x: number; y: number; amount: number; crit: boolean; jackpot: boolean; toPlayer: boolean; weak?: boolean; open?: boolean }
  | { type: 'kill'; x: number; y: number; enemy: string }
  | { type: 'pickup'; kind: string; value: number; playerId: number }
  | { type: 'jackpot'; x: number; y: number; chips: number }
  | { type: 'spinStart'; propId: number }
  | { type: 'spinEnd'; propId: number; good: number }
  | { type: 'bonusReady'; propId: number }
  | { type: 'pot'; id: string; chips: number }
  | { type: 'say'; who: string; text: string }
  | { type: 'hint'; id: string }
  | { type: 'prizeTaken'; option: PickOption | null }
  | { type: 'broke'; x: number; y: number; look: string }
  | { type: 'chain'; x1: number; y1: number; x2: number; y2: number }
  | { type: 'whip'; x1: number; y1: number; x2: number; y2: number }
  | { type: 'flash'; x: number; y: number; hit: boolean }
  | { type: 'roulette'; call: 0 | 1 }
  | { type: 'score'; x: number; y: number; points: number; combo: number }
  | { type: 'morph'; x: number; y: number }
  | { type: 'ending' }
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
  | { type: 'bossRoomCleared' }
  | { type: 'sauna' }
  | { type: 'bossRoomEntered'; boss: string };

export type Action =
  | { type: 'm'; op: 'spin' | 'double' | 'hold' | 'skip' | 'keep' | 'leave' | 'bet' | 'lock' | 'wager' | 'sel' | 'risk' | 'dig' | 'cheese'; n?: number }
  | { type: 'pick'; index: number } // 0-2 take one, 3 = take the chips instead
  | { type: 'buy'; item: 'health' | 'ammo' | 'repair' }
  | { type: 'swapPart'; slot: number }
  | { type: 'blackjack'; move: 'deal' | 'hit' | 'stand' | 'double' | 'betUp' | 'betDown' }
  | { type: 'elevator'; choice: 'cashOut' | 'climb'; theme?: string }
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
  visited: string[]; // themed floors already done this lap
  side: { floor: Floor; enemies: Enemy[]; pickups: Pickup[]; x: number; y: number; weapons: Gear[] } | null; // the floor waiting while you ride the coaster
  beaten: number; // times Big Casino has been beaten
  frozen: boolean; // everyone is busy at a machine or choosing a prize: the fight waits
  jackpot: { value: number; target: number; count: number };
  pots: Record<string, { v: number; hit: number }>; // MINI, MAJOR, GRAND: what is in it, and the secret number it drops at
  events: SimEvent[];
  status: 'playing' | 'won' | 'lost';
  endT: number; // countdown before the win/death screen shows
  stats: { kills: number; chipsEarned: number; jackpots: number; spins: number; features: number; hands: number; parries: number; biggestWin: number; losses: number };
}
