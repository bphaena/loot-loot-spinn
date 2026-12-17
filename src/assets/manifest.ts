// THE ASSET MANIFEST — the single list of every picture and sound in the game.
//
// Game code only ever asks for an asset by its key (for example 'char_kenny_0').
// To swap in a bought sprite pack later, change an entry here from
//   { kind: 'generated', ... }  to  { kind: 'file', url: 'assets/whatever.png' }
// and no game code has to change.

import { CHIP_DENOMS } from '../data/balance';
import { WEAPON_BASES } from '../data/weapons';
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
  pitboss: { skin: '#e0b090', hair: '#1a1a1a', hairStyle: 'slick', top: '#6a6a7c', top2: '#f2f2f2', pants: '#4a4a5a', shoes: '#000', extra: ['tie', 'chain'], wide: true },
};

function build(): Record<string, ImageAsset> {
  const m: Record<string, ImageAsset> = {
    tile_casino_floor: gen(16, 16, D.tileCasinoFloor),
    tile_rest_floor: gen(16, 16, D.tileRestFloor),
    tile_boss_floor: gen(16, 16, D.tileBossFloor),
    tile_club_floor: gen(16, 16, D.tileClubFloor),
    tile_club_wallface: gen(16, 16, D.tileClubWallFace),
    tile_casino_wall: gen(16, 16, D.tileWall),
    tile_casino_wallface: gen(16, 16, D.tileWallFace),
    tile_bath: gen(16, 16, D.tileBath),
    tile_wrap: gen(16, 16, D.tileWrap),
    tile_table: gen(16, 16, D.tileTable),
    prop_slot: gen(20, 34, D.slotGear),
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
