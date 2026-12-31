// THE ASSET MANIFEST — the single list of every picture and sound in the game.
//
// Game code only ever asks for an asset by its key (for example 'char_kenny_0').
// To swap in a bought sprite pack later, change an entry here from
//   { kind: 'generated', ... }  to  { kind: 'file', url: 'assets/whatever.png' }
// and no game code has to change.

import { CHIP_DENOMS } from '../data/balance';
import { WEAPON_BASES } from '../data/weapons';
import { CLASSES } from '../data/classes';
import { RARITIES } from '../data/rarities';
import * as I from './items';
import * as S from './scenery';
import { hexOf } from './paint';
import { person, PERSON_FRAMES, PERSON_H, PERSON_W, type Look } from './people';

export type ImageAsset =
  | { kind: 'generated'; w: number; h: number; draw: (c: CanvasRenderingContext2D) => void; smooth?: boolean }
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
const soft = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): ImageAsset => ({ kind: 'generated', w, h, draw, smooth: true }); // glows and shadows: smooth, not blocky

// How each character looks. Readable at a glance: every type has its own silhouette + colours.
export const LOOKS: Record<string, Look> = {
  kenny: { skin: '#f4c8a0', hair: '#7a4420', hairStyle: 'short', hat: 'visor', outfit: 'jacket', top: '#ff3045', shirt: '#ffffff', pants: '#2f6bff', shoes: '#f4f0ff', extra: ['chain'] },
  slick: { skin: '#c08a5a', hair: '#3a2a78', hairStyle: 'slick', outfit: 'jacket', top: '#2a6bff', shirt: '#f4f4ff', tie: '#ff3045', pants: '#2348c8', shoes: '#4a3020', extra: ['shades'] },
  jimmy: { skin: '#ecd8c0', hair: '#d8ff2a', hairStyle: 'messy', outfit: 'hoodie', top: '#18c85a', pants: '#8a4cff', shoes: '#ff7a1a', extra: ['rednose', 'bags', 'stubble'] },
  croupier: { skin: '#e0a878', hair: '#5a2a1a', hairStyle: 'ponytail', outfit: 'vest', top: '#ff2a55', shirt: '#ffffff', pants: '#3a2a98', shoes: '#1a1424', extra: ['bowtie'] },
  old: { skin: '#f0ccb0', hair: '#e4e4f4', hairStyle: 'curls', outfit: 'cardigan', top: '#b45cff', shirt: '#ffd0ec', pants: '#5a9aff', shoes: '#f4f4ff', extra: ['walker', 'glasses'], hunch: true },
  drunk: { skin: '#f0b090', hair: '#5a3a20', hairStyle: 'messy', outfit: 'jacket', top: '#2fd8b0', shirt: '#fff4d8', tie: '#ff8a1a', pants: '#c87a2a', shoes: '#7a3a18', extra: ['bottle', 'rednose', 'stubble'] },
  bachelor: { skin: '#f4c8a0', hair: '#4a2a14', hairStyle: 'short', hat: 'partyhat', outfit: 'aloha', top: '#10c8f0', pants: '#ffe08a', shoes: '#f4f4ff', extra: ['lei'] },
  groom: { skin: '#f4c8a0', hair: '#3a2014', hairStyle: 'short', hat: 'tophat', outfit: 'jacket', top: '#4038a8', shirt: '#ffffff', pants: '#342c90', shoes: '#241c70', extra: ['bowtie', 'flower', 'champagne'] },
  security: { skin: '#a86c44', hair: '#2a1a14', hairStyle: 'bald', outfit: 'jacket', top: '#3c46b0', shirt: '#ffffff', tie: '#ffd21a', pants: '#303890', shoes: '#241c60', extra: ['shades', 'earpiece', 'baton'], wide: true },
  dealer: { skin: '#dca880', hair: '#2a2030', hairStyle: 'slick', hat: 'visor', outfit: 'vest', top: '#8a2cff', shirt: '#ffffff', pants: '#3a2a98', shoes: '#241c60', extra: ['bowtie', 'cards', 'moustache'] },
  waitress: { skin: '#f4c8a0', hair: '#ff5a1a', hairStyle: 'ponytail', outfit: 'dress', top: '#ff3cb4', pants: '#3a1a3a', shoes: '#e0283a', extra: ['tray'] },
  highroller: { skin: '#e8b898', hair: '#e4e4f0', hairStyle: 'slick', hat: 'stetson', outfit: 'jacket', top: '#ffffff', shirt: '#ff2a8a', pants: '#fff0c8', shoes: '#ffb01a', extra: ['chain', 'shades', 'cigar'], wide: true },
  speeddealer: { skin: '#fce8dc', hair: '#f8f8ff', hairStyle: 'wild', outfit: 'vest', top: '#ff2030', shirt: '#ffffff', pants: '#3a2a98', shoes: '#ffffff', extra: ['bowtie', 'rednose', 'manic', 'cards'] },
  bigpharma: { skin: '#e8ccb8', hair: '#6aff2a', hairStyle: 'slick', outfit: 'coat', top: '#eef4ff', shirt: '#8ad0ff', tie: '#e0283a', pants: '#5ac8ff', shoes: '#f4f4ff', extra: ['goggles', 'clipboard'], wide: true },
  pitboss: { skin: '#dca480', hair: '#2a2030', hairStyle: 'slick', outfit: 'jacket', top: '#8a4cf0', shirt: '#ffffff', tie: '#ff2a3a', pants: '#6a34d0', shoes: '#2a1c70', extra: ['pinstripe', 'moustache', 'cigar', 'flower'], wide: true },
};

/** How many carpet and wallpaper sets there are ('*' in a theme's picture names is replaced by the set number). */
export const CARPET_COUNT = 4;
// The carpet and wallpaper change as you climb.
const CARPETS: { floor: S.FloorColours; wall: string; stripe: string }[] = [
  { floor: { a: '#45d3cd', b: '#58ddd6', mark: '#7ae8e0' }, wall: '#ff4a5e', stripe: '#fff4e0' }, // turquoise floor, red and cream walls
  { floor: { a: '#ffb08a', b: '#ffbd9a', mark: '#ffd0b4' }, wall: '#2a8cff', stripe: '#ffffff' }, // peach floor, blue and white walls
  { floor: { a: '#b9a0ff', b: '#c5afff', mark: '#d6c6ff' }, wall: '#ff9a1a', stripe: '#fff0b0' }, // lilac floor, orange and cream walls
  { floor: { a: '#8fdf62', b: '#9ee774', mark: '#b6f090' }, wall: '#ff4ab0', stripe: '#ffffff' }, // lime floor, pink and white walls
];

function build(): Record<string, ImageAsset> {
  const m: Record<string, ImageAsset> = {
    // floors: any whole number of 32-pixel tiles, repeated across the room
    floor_lobby: gen(128, 128, S.lobbyMarble),
    floor_rest: gen(128, 128, S.restFloor),
    floor_club: gen(128, 128, S.clubFloor),
    floor_groom: gen(128, 128, S.ballroomFloor),
    floor_speeddealer: gen(128, 128, S.speedFloor),
    floor_bigpharma: gen(128, 128, S.labFloor),
    floor_pitboss: gen(128, 128, S.pitFloor),
    floor_bath: gen(128, 128, S.bathFloor),
    floor_wrap: gen(32, 32, S.wrapDoor),
    wall_top: gen(64, 64, S.wallTop),
    // hung on the walls
    deco_sconce: gen(12, 18, S.sconce),
    deco_painting_0: gen(30, 18, S.painting(0)),
    deco_painting_1: gen(30, 18, S.painting(1)),
    deco_painting_2: gen(30, 18, S.painting(2)),
    deco_neon_0: gen(32, 15, S.neon('BAR', '#ff5ad1', 32, 15)),
    deco_neon_1: gen(32, 15, S.neon('777', '#ffd23e', 32, 15)),
    deco_neon_2: gen(44, 15, S.neon('POKER', '#5af0ff', 44, 15)),
    deco_neon_3: gen(44, 15, S.neon('SLOTS', '#9a7aff', 44, 15)),
    // furniture and machines
    prop_pillar: gen(34, 58, S.pillar),
    prop_slot_0: gen(50, 80, S.slotGear(0)),
    prop_slot_1: gen(50, 80, S.slotGear(1)),
    prop_cashier: gen(138, 100, S.cashierBooth),
    prop_elevator_closed: gen(80, 66, S.elevator(false)),
    prop_elevator_open: gen(80, 66, S.elevator(true)),
    prop_arrival: gen(60, 36, S.arrivalMat),
    prop_bathSign: gen(34, 28, S.bathSign),
    prop_sink: gen(40, 56, S.sink),
    prop_blackjack: gen(100, 58, S.blackjackTable),
    prop_bossSign: gen(30, 30, S.bossSign),
    prop_clubSign: gen(160, 26, S.neon('BALLERS CLUB', '#ff5ad1', 160, 26, 2)),
    table_banquet: gen(66, 50, S.tableBanquet),
    table_lounge: gen(66, 46, S.tableLounge),
    // backdrops
    bg_skyline: gen(640, 200, S.skyline),
    proj_bullet: gen(17, 10, I.bullet),
    proj_coin: gen(19, 19, I.coin),
    proj_dice: gen(23, 23, I.dice),
    proj_champagne: gen(17, 17, I.champagne),
    proj_reflect: gen(25, 25, I.reflectOrb),
    proj_card: gen(19, 23, I.card),
    proj_cork: gen(21, 21, I.cork),
    proj_pill: gen(24, 16, I.pill),
    proj_curse: gen(27, 27, I.curse),
    proj_enemychip: gen(24, 24, I.enemyChip),
    proj_shell: gen(20, 20, I.shell),
    proj_rail: gen(34, 11, I.rail),
    proj_pcard: gen(17, 13, I.playerCard),
    pick_ammo: gen(26, 22, I.ammoBox),
    pick_health: gen(23, 21, I.heart),
    fx_shadow: soft(32, 14, I.shadow),
    fx_glow: soft(64, 64, I.glow),
    fx_smoke: soft(48, 48, I.smoke),
    fx_ring: soft(128, 128, I.ring),
    fx_edge: soft(256, 144, I.edge),
    fx_muzzle: gen(36, 30, I.muzzle),
    fx_spark: gen(13, 13, I.spark),
    fx_pixel: gen(2, 2, I.pixel),
  };
  CARPETS.forEach((p, i) => {
    m[`floor_carpet_${i}`] = gen(256, 256, S.carpet(p.floor));
    m[`wall_face_${i}`] = gen(64, 32, S.wallFace(p.wall, p.stripe));
  });
  m.wall_face_club = gen(64, 32, S.wallFace('#ff3cb4', '#ffe14a'));
  m.wall_face_boss = gen(64, 32, S.wallFace('#ffc21a', '#ff3045'));
  for (let k = 0; k < 4; k++) { m[`table_${k}`] = gen(66, 46, S.table(k)); for (let f = 0; f < 2; f++) m[`prop_slotDecor_${k}_${f}`] = gen(34, 58, S.slotDecor(k, f)); }
  for (const [id, look] of Object.entries(LOOKS)) for (let f = 0; f < PERSON_FRAMES; f++) {
    m[`char_${id}_${f}`] = gen(PERSON_W, PERSON_H, person(look, f));
    if (CLASSES[id]) m[`char_${id}_back_${f}`] = gen(PERSON_W, PERSON_H, person(look, f, true)); // players turn round when they aim up
  }
  CHIP_DENOMS.forEach((d, i) => { m[`chip_${i}`] = gen(20, 20, I.chip(hexOf(d.color))); });
  // one picture per gun per rarity: each rarity has its own finish
  for (const id of Object.keys(WEAPON_BASES)) for (const q of RARITIES) m[`gun_${id}_${q.id}`] = gen(I.GUN_W, I.GUN_H, I.gun(id, q.id));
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
