// THE ASSET MANIFEST — the single list of every picture and sound in the game.
//
// Game code only ever asks for an asset by its key (for example 'char_kenny_0').
// To swap in a bought sprite pack later, change an entry here from
//   { kind: 'generated', ... }  to  { kind: 'file', url: 'assets/whatever.png' }
// and no game code has to change.

import { CHIP_DENOMS } from '../data/balance';
import { WEAPON_BASES } from '../data/weapons';
import { CABINETS, FACES, finPic, FLOORS, LIVE_PICS, PROPS, prizeCrate, shieldPic, SHOTS, WALLS } from './places';
import { SPRITES } from './cast';
import { icon, ICON_NAMES } from './icons';
import * as D from './draw';

export type ImageAsset =
  | { kind: 'generated'; w: number; h: number; draw: (c: CanvasRenderingContext2D) => void }
  | { kind: 'file'; url: string };

export type SoundAsset =
  | { kind: 'synth'; notes: SynthNote[] }
  | { kind: 'file'; url: string };

export interface SynthNote {
  wave: 'sine' | 'square' | 'sawtooth' | 'triangle' | 'noise';
  from: number; to?: number; // pitch in Hz (slides from -> to)
  dur: number; // seconds
  vol?: number;
  at?: number; // start delay in seconds
}

const gen = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): ImageAsset => ({ kind: 'generated', w, h, draw });

// How each character looks. Readable at a glance: every type has its own silhouette + colours.
export const LOOKS: Record<string, D.Look> = {
  kenny: { skin: '#f0c8a0', hair: '#5a3516', hairStyle: 'visor', top: '#c8232f', top2: '#f2f2f2', pants: '#2a2a40', shoes: '#111', extra: ['chain'] },
  slick: { skin: '#c89868', hair: '#16161c', hairStyle: 'slick', top: '#1c2a5a', top2: '#f2f2f2', pants: '#16161c', shoes: '#000', extra: ['shades', 'tie'] },
  jimmy: { skin: '#e8d0b8', hair: '#c8d84a', hairStyle: 'messy', top: '#3a8a4a', top2: '#2a2a33', pants: '#5a4a3a', shoes: '#f2f2f2', extra: ['rednose'] },
  old: { skin: '#e8c4a8', hair: '#e8e8f0', hairStyle: 'bun', top: '#b48ad6', pants: '#7a6a5a', shoes: '#f2f2f2', extra: ['walker', 'glasses'], hunch: true },
  drunk: { skin: '#e8b090', hair: '#3a2a1a', hairStyle: 'messy', top: '#8fb0a0', top2: '#f2f2f2', pants: '#4a4a3a', shoes: '#3a210c', extra: ['bottle', 'rednose'] },
  bachelor: { skin: '#f0c8a0', hair: '#2a1a0a', hairStyle: 'partyhat', top: '#22b8c8', pants: '#e8dcc0', shoes: '#f2f2f2', extra: ['lei'] },
  groom: { skin: '#f0c8a0', hair: '#111', hairStyle: 'tophat', top: '#16161c', top2: '#f2f2f2', pants: '#16161c', shoes: '#000', extra: ['bowtie'] },
  security: { skin: '#b07850', hair: '#111', hairStyle: 'bald', top: '#101014', top2: '#f2f2f2', pants: '#101014', shoes: '#000', extra: ['shades', 'earpiece', 'tie'], wide: true },
  dealer: { skin: '#d8a880', hair: '#1a1a1a', hairStyle: 'visor', top: '#f2f2f2', top2: '#16161c', pants: '#16161c', shoes: '#000', extra: ['vest', 'bowtie'] },
  waitress: { skin: '#f0c8a0', hair: '#c8402e', hairStyle: 'bun', top: '#ff5ad1', top2: '#f2f2f2', pants: '#3a1a3a', shoes: '#c22', extra: ['bottle'] },
  highroller: { skin: '#e8c4a8', hair: '#d8d8e0', hairStyle: 'slick', top: '#f2f2f2', top2: '#ffd23e', pants: '#f2f2f2', shoes: '#8a6a1c', extra: ['chain', 'shades'], wide: true },
  speeddealer: { skin: '#f4e0d0', hair: '#f2f2f2', hairStyle: 'messy', top: '#c8202e', top2: '#f2f2f2', pants: '#16161c', shoes: '#f2f2f2', extra: ['vest', 'bowtie', 'rednose'] },
  bigpharma: { skin: '#e0c0b0', hair: '#9aff6a', hairStyle: 'slick', top: '#f2f2f2', top2: '#9ad8ff', pants: '#c8c8d8', shoes: '#f2f2f2', extra: ['glasses', 'tie'], wide: true },
  tourist: { skin: '#f0b8a0', hair: '#f2e8c8', hairStyle: 'cap', top: '#ff9a2e', top2: '#5af0ff', pants: '#d8c8a0', shoes: '#f2f2f2', extra: ['camera', 'shades'] },
  towelboy: { skin: '#c89868', hair: '#1a1a1a', hairStyle: 'short', top: '#f2f8ff', top2: '#5ab4ff', pants: '#f2f8ff', shoes: '#c8a070', extra: ['towel'] },
  bather: { skin: '#f0b8a0', hair: '#3a2a1a', hairStyle: 'bald', top: '#f0b8a0', pants: '#ff5a5a', shoes: '#f0b8a0', extra: ['ring', 'shades'], wide: true },
  dancer: { skin: '#b07850', hair: '#5af0ff', hairStyle: 'beehive', top: '#ff3b8a', top2: '#ffd23e', pants: '#b07850', shoes: '#ff3b8a', extra: ['boa'] },
  bachelorette: { skin: '#f0c8a0', hair: '#c88a3a', hairStyle: 'veil', top: '#ff8ad8', top2: '#fff', pants: '#f0c8a0', shoes: '#fff', extra: ['sash', 'bottle'] },
  assistant: { skin: '#f0c8a0', hair: '#c8402e', hairStyle: 'long', top: '#8a3ae0', top2: '#ffd23e', pants: '#2a1a3a', shoes: '#8a3ae0', extra: ['knives'] },
  tophalf: { skin: '#f0c8a0', hair: '#c8402e', hairStyle: 'long', top: '#8a3ae0', top2: '#ffd23e', pants: '#2a1a3a', shoes: '#8a3ae0', extra: ['knives'], only: 'top' },
  bottomhalf: { skin: '#f0c8a0', hair: '#c8402e', hairStyle: 'long', top: '#8a3ae0', pants: '#8a3ae0', shoes: '#ffd23e', only: 'bottom' },
  statue: { skin: '#c8ccd8', hair: '#a8acb8', hairStyle: 'tophat', top: '#b8bcc8', top2: '#d8dce8', pants: '#a0a4b0', shoes: '#888c98', extra: ['bowtie'] },
  elvish: { skin: '#e8b890', hair: '#16121e', hairStyle: 'pompadour', top: '#f6f6ff', top2: '#ffd23e', pants: '#f6f6ff', shoes: '#fff', extra: ['shades', 'collar'], wide: true },
  rep: { skin: '#f0c8a0', hair: '#c8a03a', hairStyle: 'slick', top: '#3a7ad8', top2: '#f2f2f2', pants: '#2a3a5a', shoes: '#1a1a1a', extra: ['tie', 'case'] },
  riot: { skin: '#2a3040', hair: '#1a2030', hairStyle: 'cap', top: '#2a3448', top2: '#4a5a78', pants: '#1a2030', shoes: '#0a0a10', extra: ['shades', 'earpiece'], wide: true },
  deeptissue: { skin: '#d89a70', hair: '#3a2010', hairStyle: 'towel', top: '#d89a70', top2: '#c88a60', pants: '#f2f8ff', shoes: '#c88a60', extra: ['mustache', 'towel'], wide: true },
  anita: { skin: '#9a6040', hair: '#ff3bb0', hairStyle: 'beehive', top: '#c820e0', top2: '#ffd23e', pants: '#9a6040', shoes: '#ffd23e', extra: ['gown', 'boa'] },
  vanisho: { skin: '#f0d0b0', hair: '#1a1a1a', hairStyle: 'tophat', top: '#1a1430', top2: '#f2f2f2', pants: '#1a1430', shoes: '#000', extra: ['cape', 'mustache', 'bowtie'] },
  decoy: { skin: '#f0d0b0', hair: '#1a1a1a', hairStyle: 'tophat', top: '#1a1430', top2: '#f2f2f2', pants: '#1a1430', shoes: '#000', extra: ['cape', 'mustache', 'bowtie'] },
  bigcasino: { skin: '#e8b090', hair: '#16121e', hairStyle: 'tophat', top: '#f2ece0', top2: '#c8202e', pants: '#f2ece0', shoes: '#16121e', extra: ['chain', 'cigar', 'cane', 'tie'], wide: true },
  operator: { skin: '#f0c8a0', hair: '#c8402e', hairStyle: 'headset', top: '#ffe14a', top2: '#ff3b3b', pants: '#2a4a8a', shoes: '#111', extra: ['vest'] },
  pitboss: { skin: '#e0b090', hair: '#1a1a1a', hairStyle: 'slick', top: '#6a6a7c', top2: '#f2f2f2', pants: '#4a4a5a', shoes: '#000', extra: ['tie', 'chain'], wide: true },
};

function build(): Record<string, ImageAsset> {
  const m: Record<string, ImageAsset> = {
    tile_casino_floor: gen(16, 16, D.tileCasinoFloor),
    tile_boss_floor: gen(16, 16, D.tileBossFloor),
    tile_club_wallface: gen(16, 16, D.tileClubWallFace),
    tile_casino_wall: gen(16, 16, D.tileWall),
    tile_casino_wallface: gen(16, 16, D.tileWallFace),
    tile_bath: gen(16, 16, D.tileBath),
    tile_wrap: gen(16, 16, D.tileWrap),
    tile_table: gen(16, 16, D.tileTable),
    prop_slotDecor: gen(18, 28, D.slotDecor),
    prop_cashier: gen(66, 40, D.cashierBooth),
    prop_elevator_closed: gen(16, 16, D.elevator(false)),
    prop_elevator_open: gen(16, 16, D.elevator(true)),
    prop_arrival: gen(16, 16, D.arrivalPad),
    prop_bathSign: gen(14, 12, D.bathSign),
    prop_sink: gen(18, 18, D.sink),
    prop_blackjack: gen(36, 24, D.blackjackTable),
    prop_bossSign: gen(14, 14, D.bossSign),
    prop_clubSign: gen(54, 11, D.clubSign),
    proj_bullet: gen(6, 3, D.bullet),
    proj_coin: gen(7, 7, D.coin),
    proj_dice: gen(9, 9, D.dice),
    proj_champagne: gen(6, 6, D.champagne),
    proj_reflect: gen(10, 10, D.reflectOrb),
    proj_card: gen(7, 9, D.card),
    proj_cork: gen(8, 8, D.cork),
    proj_pill: gen(9, 6, D.pill),
    proj_curse: gen(11, 11, D.curse),
    proj_shell: gen(9, 9, D.shell),
    proj_rail: gen(16, 5, D.rail),
    proj_pcard: gen(8, 6, D.playerCard),
    pick_ammo: gen(12, 10, D.ammoBox),
    pick_health: gen(11, 10, D.heart),
    fx_shadow: gen(16, 8, D.shadow),
    fx_glow: gen(64, 64, D.glow),
    fx_pixel: gen(2, 2, D.pixel),
  };
  for (const [id, look] of Object.entries(LOOKS)) for (let f = 0; f < 3; f++) m[`char_${id}_${f}`] = gen(D.PERSON_W, D.PERSON_H, D.person(look, f));
  for (const [id, sp] of Object.entries(SPRITES)) for (let f = 0; f < 3; f++) m[`char_${id}_${f}`] = gen(sp.w, sp.h, sp.draw(f));
  for (const [id, draw] of Object.entries(FLOORS)) m[`tile_${id}_floor`] = gen(16, 16, draw);
  for (const [id, draw] of Object.entries(WALLS)) m[`tile_${id}_wall`] = gen(16, 16, draw);
  for (const [id, draw] of Object.entries(FACES)) m[`tile_${id}_wallface`] = gen(16, 16, draw);
  for (const [id, draw] of Object.entries(CABINETS)) m[`mach_${id}`] = gen(28, 42, draw);
  for (const [id, q] of Object.entries(LIVE_PICS)) m[`live_${id}`] = gen(q.w, q.h, q.draw);
  for (const [id, q] of Object.entries(PROPS)) m[`prop_${id}`] = gen(q.w, q.h, q.draw);
  for (const [id, [w, h, draw]] of Object.entries(SHOTS)) m[`proj_${id}`] = gen(w, h, draw);
  for (const id of ICON_NAMES) m[`icon_${id}`] = gen(16, 16, icon(id));
  m.pick_prize = gen(18, 18, prizeCrate);
  m.fx_shield = gen(9, 22, shieldPic);
  m.fx_fin = gen(18, 14, finPic);
  CHIP_DENOMS.forEach((d, i) => { m[`chip_${i}`] = gen(9, 9, D.chip(d.color)); });
  for (const id of Object.keys(WEAPON_BASES)) {
    m[`gun_${id}`] = gen(18, 11, D.gun(id));
    m[`gun_${id}_chippy`] = gen(18, 11, D.gun(id, true));
  }
  return m;
}

export const IMAGES: Record<string, ImageAsset> = build();

const n = (wave: SynthNote['wave'], from: number, to: number, dur: number, vol = 0.2, at = 0): SynthNote => ({ wave, from, to, dur, vol, at });
const synth = (...notes: SynthNote[]): SoundAsset => ({ kind: 'synth', notes });

export const SOUNDS: Record<string, SoundAsset> = {
  shot: synth(n('square', 620, 140, 0.08, 0.12), n('noise', 0, 0, 0.06, 0.12)),
  shot_heavy: synth(n('square', 320, 70, 0.16, 0.16), n('noise', 0, 0, 0.14, 0.2)),
  chipThrow: synth(n('triangle', 900, 1500, 0.07, 0.12)),
  chipCharged: synth(n('triangle', 600, 2200, 0.16, 0.16), n('square', 1200, 2400, 0.1, 0.05, 0.05)),
  hit: synth(n('square', 220, 110, 0.05, 0.08)),
  jackpotHit: synth(n('square', 880, 880, 0.05, 0.08), n('square', 1320, 1320, 0.07, 0.08, 0.05)),
  kill: synth(n('sawtooth', 300, 60, 0.18, 0.12), n('noise', 0, 0, 0.1, 0.08)),
  hurt: synth(n('sawtooth', 180, 80, 0.2, 0.2)),
  chip: synth(n('sine', 1800, 2400, 0.05, 0.08)),
  boing: synth(n('sine', 180, 620, 0.16, 0.12), n('sine', 620, 300, 0.12, 0.08, 0.14)),
  fuse: synth(n('noise', 0, 0, 0.5, 0.05), n('square', 1400, 1800, 0.4, 0.02)),
  woo: synth(n('sawtooth', 500, 1250, 0.3, 0.06), n('sawtooth', 530, 1310, 0.34, 0.05), n('triangle', 480, 1190, 0.32, 0.08)),
  knife: synth(n('triangle', 2600, 1700, 0.06, 0.08), n('noise', 0, 0, 0.03, 0.05)),
  note: synth(n('triangle', 740, 740, 0.12, 0.1), n('sine', 1110, 1110, 0.16, 0.05)),
  zap: synth(n('sawtooth', 2200, 300, 0.11, 0.1), n('noise', 0, 0, 0.06, 0.08)),
  claw: synth(n('square', 160, 120, 0.12, 0.08), n('square', 210, 170, 0.12, 0.06, 0.1)),
  coinIn: synth(n('sine', 1500, 1500, 0.05, 0.14), n('sine', 2100, 2100, 0.22, 0.14, 0.06), n('square', 90, 60, 0.1, 0.1, 0.12)),
  reelStop: synth(n('square', 190, 90, 0.07, 0.2), n('noise', 0, 0, 0.05, 0.16), n('sine', 95, 60, 0.12, 0.22)),
  crowd: synth(n('noise', 0, 0, 0.9, 0.12), n('sawtooth', 420, 700, 0.6, 0.03), n('sawtooth', 520, 850, 0.7, 0.03, 0.08), n('triangle', 640, 980, 0.6, 0.04, 0.05)),
  dove: synth(n('noise', 0, 0, 0.05, 0.08), n('noise', 0, 0, 0.05, 0.08, 0.08), n('noise', 0, 0, 0.05, 0.08, 0.16), n('sine', 700, 540, 0.2, 0.05)),
  lever: synth(n('square', 130, 70, 0.14, 0.18), n('square', 420, 200, 0.1, 0.08, 0.06), n('noise', 0, 0, 0.12, 0.1, 0.05)),
  gate: synth(n('sawtooth', 90, 45, 0.4, 0.2), n('noise', 0, 0, 0.2, 0.18, 0.2)),
  prize: synth(...[659, 784, 988, 1319].map((f, i) => n('triangle', f, f, 0.12, 0.13, i * 0.07))),
  ballDrop: synth(...[0, 0.1, 0.19, 0.27, 0.34, 0.4].map((t, i) => n('triangle', 1500 - i * 90, 1200 - i * 90, 0.04, 0.1, t))),
  hat: synth(n('sine', 200, 1100, 0.18, 0.12), n('noise', 0, 0, 0.12, 0.1, 0.1)),
  eat: synth(n('noise', 0, 0, 0.06, 0.14), n('noise', 0, 0, 0.06, 0.14, 0.12), n('noise', 0, 0, 0.06, 0.14, 0.24), n('sine', 300, 180, 0.2, 0.1, 0.34)),
  clang: synth(n('square', 1200, 1100, 0.06, 0.08), n('triangle', 2450, 2400, 0.2, 0.06)),
  bigShot: synth(n('sine', 180, 45, 0.3, 0.3), n('square', 900, 200, 0.12, 0.1)),
  equip: synth(n('square', 300, 300, 0.03, 0.1), n('square', 520, 520, 0.04, 0.1, 0.07), n('sine', 1040, 1040, 0.12, 0.08, 0.13)),
  // the machines
  reelTick: synth(n('square', 700, 500, 0.012, 0.035)),
  winSmall: synth(...[784, 1047, 1319].map((f, i) => n('square', f, f, 0.1, 0.08, i * 0.08))),
  winBig: synth(...[523, 659, 784, 1047, 1319, 1047, 1319, 1568].map((f, i) => n('square', f, f, 0.12, 0.09, i * 0.09)), n('triangle', 131, 131, 0.7, 0.2), n('noise', 0, 0, 0.5, 0.08)),
  winHuge: synth(...[523, 659, 784, 1047, 784, 1047, 1319, 1568, 1319, 1568, 2093, 2637].map((f, i) => n('square', f, f, 0.14, 0.1, i * 0.1)), ...[131, 175, 196, 262].map((f, i) => n('sawtooth', f, f, 0.32, 0.1, i * 0.3)), n('noise', 0, 0, 1.2, 0.08), n('sine', 2637, 2637, 1, 0.08, 1.2)),
  loseSad: synth(n('triangle', 330, 311, 0.16, 0.1), n('triangle', 262, 220, 0.3, 0.1, 0.17)),
  doom: synth(n('sawtooth', 70, 35, 1.3, 0.28), n('sawtooth', 99, 49, 1.3, 0.16), n('square', 666, 60, 1.1, 0.06), n('noise', 0, 0, 0.8, 0.12)),
  chomp: synth(n('noise', 0, 0, 0.05, 0.14), n('square', 240, 90, 0.08, 0.1), n('sine', 900, 1400, 0.1, 0.06, 0.05)),
  peg: synth(n('triangle', 1700, 1500, 0.03, 0.09)),
  vaultCoin: synth(n('sine', 1200, 1200, 0.06, 0.14), n('triangle', 1800, 1800, 0.18, 0.1, 0.05), n('noise', 0, 0, 0.04, 0.1)),
  wheelTick: synth(n('square', 950, 700, 0.02, 0.07)),
  tension: synth(n('sine', 220, 660, 0.7, 0.07), n('sine', 330, 990, 0.7, 0.05)),
  talk: synth(n('square', 210, 190, 0.03, 0.03)),
  pickup: synth(n('sine', 700, 1100, 0.1, 0.12)),
  reload: synth(n('square', 200, 200, 0.03, 0.08), n('square', 320, 320, 0.03, 0.08, 0.12)),
  empty: synth(n('square', 120, 120, 0.03, 0.08)),
  dash: synth(n('noise', 0, 0, 0.09, 0.1), n('sine', 500, 180, 0.1, 0.08)),
  parrySwing: synth(n('triangle', 700, 1100, 0.05, 0.06)),
  parry: synth(n('square', 1800, 2600, 0.07, 0.16), n('sine', 2600, 3200, 0.2, 0.12, 0.05), n('noise', 0, 0, 0.05, 0.1)),
  switch: synth(n('square', 240, 240, 0.03, 0.08), n('square', 420, 420, 0.04, 0.08, 0.06)),
  lock: synth(n('square', 900, 600, 0.05, 0.1)),
  explosion: synth(n('sine', 140, 40, 0.3, 0.3), n('noise', 0, 0, 0.3, 0.25)),
  card: synth(n('triangle', 1500, 900, 0.04, 0.05)),
  cork: synth(n('square', 300, 900, 0.06, 0.14), n('noise', 0, 0, 0.04, 0.1)),
  pill: synth(n('sine', 900, 500, 0.08, 0.06)),
  curse: synth(n('sawtooth', 700, 200, 0.2, 0.1)),
  lob: synth(n('sine', 300, 700, 0.18, 0.08)),
  splash: synth(n('noise', 0, 0, 0.18, 0.12), n('sine', 200, 90, 0.15, 0.1)),
  morph: synth(n('sawtooth', 80, 320, 1.4, 0.18), n('square', 60, 240, 1.4, 0.08)),
  laserCharge: synth(n('sine', 300, 1800, 0.9, 0.1), n('sawtooth', 150, 900, 0.9, 0.05)),
  pause: synth(n('sine', 520, 390, 0.1, 0.1)),
  menu: synth(n('sine', 660, 880, 0.08, 0.1)),
  buy: synth(n('sine', 880, 880, 0.06, 0.12), n('sine', 1320, 1320, 0.12, 0.12, 0.07)),
  deny: synth(n('square', 160, 120, 0.15, 0.1)),
  spinTick: synth(n('square', 1000, 1000, 0.015, 0.04)),
  spinEnd: synth(n('sine', 520, 520, 0.08, 0.12), n('sine', 780, 780, 0.14, 0.12, 0.08)),
  feature: synth(...[523, 659, 784, 1047, 1319, 1568, 2093].map((f, i) => n('square', f, f, 0.14, 0.1, i * 0.09)), n('sine', 2093, 2093, 0.6, 0.1, 0.63)),
  jackpot: synth(...[784, 988, 1175, 1568, 1175, 1568, 1976, 2349].map((f, i) => n('square', f, f, 0.1, 0.1, i * 0.08))),
  counterStance: synth(n('sine', 1400, 1400, 0.3, 0.1), n('sine', 2100, 2100, 0.3, 0.05)),
  counter: synth(n('square', 1600, 400, 0.2, 0.18), n('noise', 0, 0, 0.12, 0.15)),
  elevator: synth(n('sine', 1047, 1047, 0.25, 0.15), n('sine', 784, 784, 0.4, 0.15, 0.25)),
  shockwave: synth(n('sine', 110, 40, 0.4, 0.3), n('noise', 0, 0, 0.25, 0.15)),
  coin: synth(n('sine', 1300, 900, 0.07, 0.06)),
  spray: synth(n('noise', 0, 0, 0.3, 0.12), n('sine', 500, 1200, 0.1, 0.06)),
  dice: synth(n('square', 500, 300, 0.05, 0.08), n('square', 420, 260, 0.05, 0.08, 0.06)),
  wrap: synth(n('sine', 300, 1400, 0.2, 0.12)),
  win: synth(...[523, 659, 784, 1047, 784, 1047, 1319].map((f, i) => n('square', f, f, 0.18, 0.1, i * 0.15))),
  bossRoom: synth(n('sawtooth', 110, 55, 0.6, 0.2), n('sawtooth', 165, 82, 0.6, 0.12, 0.1), n('noise', 0, 0, 0.3, 0.1)),
  lose: synth(...[392, 330, 262, 196].map((f, i) => n('sawtooth', f, f * 0.95, 0.3, 0.1, i * 0.25))),
};
